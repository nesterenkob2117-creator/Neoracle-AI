
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { Message, ChatSession } from './types';
import { THEME, NeuralProfile, PROFILES } from './constants';
import NeuralNetworkVis from './components/NeuralNetworkVis';
import ChatInterface from './components/ChatInterface';
import Sidebar from './components/Sidebar';
import LiveNeuralLink from './components/LiveNeuralLink';
import Logo from './components/Logo';
import { streamResponse, generateChatTitle } from './services/geminiService';

const STORAGE_KEY = 'neoracle_vault_data';
const THREE_D_URL = 'https://ai.studio/apps/drive/1rcSSYIp9vhrICyyFyuDZyyaHIlyB5_Tw';

const App: React.FC = () => {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [profile, setProfile] = useState<NeuralProfile>('neoracle');

  // Load chats from local storage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as ChatSession[];
        const hydrated = parsed.map(s => ({
          ...s,
          messages: s.messages.map(m => ({ ...m, timestamp: new Date(m.timestamp) }))
        }));
        setSessions(hydrated);
        if (hydrated.length > 0) {
          const latest = hydrated.sort((a, b) => b.updatedAt - a.updatedAt)[0];
          setCurrentSessionId(latest.id);
        }
      } catch (e) {
        console.error("Failed to parse saved chats", e);
      }
    }
  }, []);

  // Save chats whenever they change
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    }
  }, [sessions]);

  const currentSession = useMemo(() => 
    sessions.find(s => s.id === currentSessionId) || null
  , [sessions, currentSessionId]);

  const messages = useMemo(() => currentSession?.messages || [], [currentSession]);

  const handleNewChat = useCallback(() => {
    const newId = Date.now().toString();
    const newSession: ChatSession = {
      id: newId,
      title: "",
      messages: [],
      updatedAt: Date.now()
    };
    setSessions(prev => [newSession, ...prev]);
    setCurrentSessionId(newId);
    setProfile('neoracle');
  }, []);

  const handleForgeNewApp = useCallback(() => {
    const newId = Date.now().toString();
    const newSession: ChatSession = {
      id: newId,
      title: "🏗️ Initializing Forge...",
      messages: [],
      updatedAt: Date.now()
    };
    setSessions(prev => [newSession, ...prev]);
    setCurrentSessionId(newId);
    setProfile('architect');
    // We don't send the message yet, just set the mode so the user knows they are "forging"
  }, []);

  const handleSelectSession = useCallback((id: string) => {
    setCurrentSessionId(id);
  }, []);

  const handleDeleteSession = useCallback((id: string) => {
    setSessions(prev => {
      const filtered = prev.filter(s => s.id !== id);
      if (currentSessionId === id) {
        const next = filtered[0];
        setCurrentSessionId(next ? next.id : null);
      }
      return filtered;
    });
  }, [currentSessionId]);

  const handlePurge = () => {
    if (window.confirm("Purge all neural memory? This will wipe your local history permanentely.")) {
      localStorage.removeItem(STORAGE_KEY);
      setSessions([]);
      setCurrentSessionId(null);
    }
  };

  const handleSendMessage = useCallback(async (content: string, image?: { data: string; mimeType: string }) => {
    let targetSessionId = currentSessionId;
    let isNewSession = false;

    if (!targetSessionId) {
      targetSessionId = Date.now().toString();
      isNewSession = true;
      const newSession: ChatSession = {
        id: targetSessionId,
        title: content.slice(0, 40) + (content.length > 40 ? "..." : ""),
        messages: [],
        updatedAt: Date.now()
      };
      setSessions(prev => [newSession, ...prev]);
      setCurrentSessionId(targetSessionId);
    }

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content,
      imageUrl: image ? `data:${image.mimeType};base64,${image.data}` : undefined,
      timestamp: new Date()
    };

    setSessions(prev => prev.map(s => {
      if (s.id === targetSessionId) {
        const newTitle = s.title || (content.slice(0, 40) + (content.length > 40 ? "..." : ""));
        return {
          ...s,
          title: newTitle,
          messages: [...s.messages, userMsg],
          updatedAt: Date.now()
        };
      }
      return s;
    }));

    setIsTyping(true);

    const assistantMsgId = (Date.now() + 1).toString();
    const assistantMsg: Message = {
      id: assistantMsgId,
      role: 'assistant',
      content: "",
      timestamp: new Date()
    };

    setSessions(prev => prev.map(s => 
      s.id === targetSessionId ? { ...s, messages: [...s.messages, assistantMsg] } : s
    ));

    const history = messages.map(m => ({
      role: m.role as 'user' | 'assistant',
      content: m.content
    }));

    try {
      const fullResponse = await streamResponse(content, (chunk, sources) => {
        setSessions(prev => prev.map(s => {
          if (s.id === targetSessionId) {
            return {
              ...s,
              messages: s.messages.map(m => {
                if (m.id === assistantMsgId) {
                  return { 
                    ...m, 
                    content: m.content + chunk,
                    sources: sources || m.sources
                  };
                }
                return m;
              })
            };
          }
          return s;
        }));
      }, history, profile, image);

      if (isNewSession || messages.length === 0) {
        const thematicTitle = await generateChatTitle(content, fullResponse);
        setSessions(prev => prev.map(s => 
          s.id === targetSessionId ? { ...s, title: thematicTitle } : s
        ));
      }

    } finally {
      setIsTyping(false);
    }
  }, [currentSessionId, messages, profile]);

  const handleOpen3D = () => {
    window.open(THREE_D_URL, '_blank');
  };

  return (
    <div className={`min-h-screen ${THEME.bg} text-zinc-100 font-sans selection:bg-cyan-500/30`}>
      <NeuralNetworkVis isActive={isTyping || isLiveActive} />
      
      <header className="fixed top-0 left-0 right-0 h-16 border-b border-white/5 bg-black/40 backdrop-blur-xl z-40 flex items-center justify-between px-6">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 hover:bg-white/5 rounded-lg transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          <div className="flex items-center gap-3">
            <Logo size={32} />
            <h1 className="text-sm font-mono uppercase tracking-[0.4em] font-bold hidden sm:block">{THEME.name}</h1>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="hidden lg:flex items-center bg-black/30 rounded-full border border-white/10 p-1">
            {(['neoracle', 'gemini', 'chatgpt', 'architect'] as NeuralProfile[]).map((p) => (
              <button
                key={p}
                onClick={() => setProfile(p)}
                className={`px-3 py-1 rounded-full text-[9px] font-mono uppercase tracking-widest transition-all ${
                  profile === p 
                    ? `bg-white/10 text-white shadow-lg` 
                    : 'text-zinc-600 hover:text-zinc-400'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button 
            onClick={handleForgeNewApp}
            className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 transition-all text-[10px] font-mono uppercase tracking-widest text-emerald-400 group animate-pulse-slow"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="group-hover:rotate-12 transition-transform"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
            Forge App
          </button>

          <button 
            onClick={handleNewChat}
            className="hidden md:flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 transition-all text-[10px] font-mono uppercase tracking-widest"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
            New Sync
          </button>
        </div>
      </header>

      <Sidebar 
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
        onExit={handlePurge}
      />

      <main className="pt-16 h-screen overflow-hidden">
        <ChatInterface 
          messages={messages}
          onSendMessage={handleSendMessage}
          isTyping={isTyping}
          onStartVideoChat={() => setIsLiveActive(true)}
          onOpen3D={handleOpen3D}
          activeProfile={profile}
        />
      </main>

      {isLiveActive && (
        <LiveNeuralLink onClose={() => setIsLiveActive(false)} />
      )}
    </div>
  );
};

export default App;
