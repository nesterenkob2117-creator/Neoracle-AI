
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Message } from '../types';
import { THEME, NeuralProfile, PROFILES } from '../constants';

interface Props {
  messages: Message[];
  onSendMessage: (text: string, image?: { data: string; mimeType: string }) => void;
  isTyping: boolean;
  onStartVideoChat: () => void;
  onOpen3D?: () => void;
  activeProfile?: NeuralProfile;
}

// Comprehensive categorized emoji library
const EMOJI_LIBRARY: Record<string, string[]> = {
  "Neural & Tech": ["🧠", "⚡", "🤖", "🌐", "⚛️", "🧬", "💻", "💾", "📡", "🛰️", "🔭", "🔬", "🔋", "🔌", "📟", "🕹️", "🎮", "🖥️", "🖨️", "🖱️"],
  "Cosmic & Mystic": ["✨", "🪐", "🌌", "🛸", "☄️", "🔮", "🧿", "🌟", "🌙", "🌞", "🌓", "🌑", "🔭", "🚀", "🛸", "👽", "👾", "👺", "👻", "💀"],
  "Expressions": ["😊", "😎", "🤔", "🧐", "🤯", "🥳", "🤩", "🫠", "🫡", "😏", "😴", "🤤", "😵‍💫", "🤐", "🫣", "🫢", "🫡", "🤫", "🤥", "🫠"],
  "Elemental": ["🔥", "💎", "🌈", "🌊", "🍀", "🍄", "🌵", "🐾", "🐲", "🌋", "🌪️", "❄️", "☀️", "💧", "🍃", "🪵", "🐚", "☀️", "⛈️", "⛅"],
  "Artifacts": ["🔑", "📦", "🏺", "📜", "🕯️", "⌛", "⚖️", "🛡️", "⚔️", "🔮", "🧿", "🪬", "💈", "🧬", "🧪", "🧫", "🌡️", "💊", "💉", "🩺"],
  "Status Icons": ["✅", "❌", "⚠️", "🆗", "🆙", "🆒", "🆕", "🆓", "🚩", "🏁", "🛑", "⭕", "⛔", "🚳", "📵", "🚭", "🔇", "🔈", "🔉", "🔊"],
  "Neural Flow": ["🔼", "🔽", "◀️", "▶️", "⏫", "⏬", "⏪", "⏩", "🔃", "🔄", "🔁", "🔂", "⏯️", "⏹️", "⏺️", "📶", "📳", "📴", "♾️", "➕"]
};

const ALL_EMOJIS = Object.values(EMOJI_LIBRARY).flat();
const QUICK_SIGNALS = ALL_EMOJIS.slice(0, 24); // First two dozen for the quick bar

const ChatInterface: React.FC<Props> = ({ 
  messages, 
  onSendMessage, 
  isTyping, 
  onStartVideoChat, 
  onOpen3D,
  activeProfile = 'neoracle'
}) => {
  const [input, setInput] = useState("");
  const [selectedImage, setSelectedImage] = useState<{ data: string; mimeType: string; preview: string } | null>(null);
  const [showFullPalette, setShowFullPalette] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const burstContainerRef = useRef<HTMLDivElement>(null);

  const isCurrentlySearching = isTyping && messages[messages.length - 1]?.sources && messages[messages.length - 1].sources!.length > 0;

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, isTyping, messages[messages.length - 1]?.content]);

  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage && lastMessage.role === 'assistant') {
      const emojiRegex = /\p{Extended_Pictographic}/gu;
      const emojis = lastMessage.content.match(emojiRegex);
      
      if (emojis && emojis.length > 0) {
        const timer = setTimeout(() => {
          triggerBurst(emojis[emojis.length - 1]);
        }, 200);
        return () => clearTimeout(timer);
      }
    }
  }, [messages.length]);

  const triggerBurst = (emoji: string) => {
    if (!burstContainerRef.current) return;
    
    for (let i = 0; i < 12; i++) {
      const el = document.createElement('div');
      el.className = 'absolute pointer-events-none text-4xl animate-bounce-fade-up z-[100]';
      el.innerText = emoji;
      
      const randomX = Math.random() * 80 + 10;
      el.style.left = `${randomX}%`;
      el.style.bottom = '20%';
      
      const glowColor = PROFILES[activeProfile].color.includes('cyan') ? '#06b6d4' : 
                        PROFILES[activeProfile].color.includes('blue') ? '#3b82f6' : '#10b981';
      
      el.style.filter = `drop-shadow(0 0 15px ${glowColor})`;
      el.style.animationDelay = `${Math.random() * 0.3}s`;
      el.style.animationDuration = `${1 + Math.random() * 0.5}s`;
      
      burstContainerRef.current.appendChild(el);
      setTimeout(() => el.remove(), 1500);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = (event.target?.result as string).split(',')[1];
      setSelectedImage({
        data: base64,
        mimeType: file.type,
        preview: URL.createObjectURL(file)
      });
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if ((!input.trim() && !selectedImage) || isTyping) return;
    
    onSendMessage(input, selectedImage ? { data: selectedImage.data, mimeType: selectedImage.mimeType } : undefined);
    setInput("");
    clearImage();
  };

  const handleInstantSignal = (emoji: string) => {
    if (isTyping) return;
    if (!input.trim() && !selectedImage) {
      onSendMessage(emoji);
      triggerBurst(emoji);
    } else {
      setInput(prev => prev + " " + emoji);
    }
  };

  const handleForgeApp = () => {
    if (isTyping) return;
    const forgePrompt = "Forge a comprehensive, modern, and production-ready web application code based on this concept: ";
    setInput(forgePrompt);
    // Focus the input
    const inputEl = document.querySelector('input[type="text"]') as HTMLInputElement;
    if (inputEl) inputEl.focus();
  };

  const currentProfile = PROFILES[activeProfile];

  // Logic to determine which emojis to show in the grid
  const visibleEmojis = useMemo(() => {
    if (activeCategory === "ALL") return ALL_EMOJIS;
    return EMOJI_LIBRARY[activeCategory] || [];
  }, [activeCategory]);

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto w-full px-4 relative z-10 overflow-hidden">
      <div ref={burstContainerRef} className="absolute inset-0 pointer-events-none overflow-hidden" />

      {/* Full Neural Palette Overlay */}
      {showFullPalette && (
        <div className="absolute inset-x-4 bottom-32 top-10 z-[200] bg-black/90 backdrop-blur-3xl border border-white/10 rounded-3xl shadow-[0_0_100px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-300">
          <div className="p-4 border-b border-white/5 flex justify-between items-center bg-zinc-900/50">
            <h3 className="text-[10px] font-mono uppercase tracking-[0.3em] text-cyan-400">Neural Signal Palette</h3>
            <button 
              onClick={() => setShowFullPalette(false)}
              className="p-2 hover:bg-white/10 rounded-full transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
          </div>
          
          <div className="flex-1 flex overflow-hidden">
            {/* Categories */}
            <div className="w-24 border-r border-white/5 flex flex-col bg-black/40 overflow-y-auto custom-scrollbar">
              {/* "ALL" Button First */}
              <button
                onClick={() => setActiveCategory("ALL")}
                className={`p-3 text-[8px] font-mono uppercase tracking-widest text-center transition-all border-b border-white/5 ${activeCategory === "ALL" ? 'text-cyan-400 bg-cyan-500/10' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                ALL
              </button>
              {Object.keys(EMOJI_LIBRARY).map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`p-3 text-[8px] font-mono uppercase tracking-widest text-center transition-all border-b border-white/5 ${activeCategory === cat ? 'text-cyan-400 bg-white/5' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  {cat.split(' ')[0]}
                </button>
              ))}
            </div>
            
            {/* Grid */}
            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-black/20">
              <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-8 gap-2 pb-12">
                {visibleEmojis.map((emoji, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      handleInstantSignal(emoji);
                    }}
                    className="aspect-square flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-cyan-500/30 transition-all text-2xl hover:scale-110 active:scale-90"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div 
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto py-8 custom-scrollbar space-y-6 scroll-smooth"
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center space-y-8 opacity-80">
            <div className={`w-20 h-20 rounded-full bg-gradient-to-br ${THEME.primary} blur-2xl animate-pulse`}></div>
            <div className="space-y-2">
              <h2 className="text-3xl font-extralight tracking-[0.3em] uppercase text-white">Neural Uplink Stable</h2>
              <p className="max-w-xs mx-auto text-[10px] font-mono uppercase tracking-widest text-zinc-500">Global Search Grounding Ready</p>
            </div>
            
            <div className="flex flex-wrap justify-center gap-4">
              <button 
                onClick={onStartVideoChat}
                className="flex items-center gap-3 px-6 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all text-xs font-light tracking-widest group"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-400 group-hover:scale-110 transition-transform"><path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2" ry="2"/></svg>
                Face-to-Face Link
              </button>
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-3 px-6 py-3 rounded-xl bg-cyan-500/10 border border-cyan-500/20 hover:bg-cyan-500/20 transition-all text-xs font-light tracking-widest group text-cyan-400"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="group-hover:scale-110 transition-transform"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                Analyze Visuals
              </button>
            </div>
          </div>
        )}
        
        {messages.map((msg) => (
          <div 
            key={msg.id} 
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div 
              className={`max-w-[85%] rounded-2xl p-4 transition-all duration-300 ${
                msg.role === 'user' 
                  ? 'bg-zinc-800/60 border border-zinc-700/50 text-white shadow-lg' 
                  : `bg-black/60 border ${THEME.border} ${THEME.glow} text-zinc-100 backdrop-blur-md`
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2 opacity-50 text-[10px] font-mono uppercase tracking-tighter">
                <div className="flex items-center gap-2">
                   <span>{msg.role === 'user' ? 'Input' : currentProfile.name}</span>
                   <span>•</span>
                   <span>{msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                {msg.sources && msg.sources.length > 0 && (
                  <div className="flex items-center gap-1 text-cyan-400">
                    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                    <span>Grounded</span>
                  </div>
                )}
              </div>

              {msg.imageUrl && (
                <div className="mb-3 rounded-xl overflow-hidden border border-white/10">
                  <img src={msg.imageUrl} alt="Uploaded content" className="max-w-full h-auto object-cover max-h-64" />
                </div>
              )}
              
              <div className="whitespace-pre-wrap leading-relaxed prose prose-invert max-w-none prose-sm overflow-x-hidden">
                {msg.content}
              </div>

              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-6 pt-4 border-t border-white/5 space-y-2">
                  <div className="flex items-center gap-2 mb-2">
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-zinc-500"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
                    <p className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest">Global Network Manifest:</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {msg.sources.map((source, idx) => (
                      <a 
                        key={idx}
                        href={source.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-2 rounded-lg bg-zinc-900/50 border border-white/5 hover:bg-zinc-800 transition-all group"
                      >
                        <div className="w-6 h-6 rounded bg-zinc-800 flex items-center justify-center shrink-0 border border-white/5 group-hover:border-cyan-500/30 transition-colors">
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-zinc-500 group-hover:text-cyan-400"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] text-zinc-300 font-medium truncate group-hover:text-white transition-colors">{source.title}</div>
                          <div className="text-[8px] text-zinc-600 font-mono truncate">{new URL(source.uri).hostname}</div>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex justify-start">
            <div className={`bg-black/40 border ${THEME.border} ${THEME.glow} rounded-2xl p-4 flex flex-col gap-3 min-w-[180px]`}>
              <div className="flex items-center gap-2">
                <div className="flex gap-1 items-center">
                  <div className={`w-1.5 h-1.5 rounded-full bg-current animate-bounce ${currentProfile.color}`} style={{ animationDelay: '0ms' }}></div>
                  <div className={`w-1.5 h-1.5 rounded-full bg-current animate-bounce ${currentProfile.color}`} style={{ animationDelay: '150ms' }}></div>
                  <div className={`w-1.5 h-1.5 rounded-full bg-current animate-bounce ${currentProfile.color}`} style={{ animationDelay: '300ms' }}></div>
                </div>
                {isCurrentlySearching && (
                  <div className="flex items-center gap-1.5 ml-2 pl-2 border-l border-white/10 text-cyan-400 animate-pulse">
                     <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="animate-[spin_4s_linear_infinite]"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                     <span className="text-[8px] font-mono uppercase tracking-widest">Searching...</span>
                  </div>
                )}
              </div>
              <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest animate-pulse">
                {isCurrentlySearching ? 'Accessing External Nodes...' : `${activeProfile} synthesizing...`}
              </span>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} className="h-4 pointer-events-none" />
      </div>

      <div className="pb-8 pt-4 shrink-0 space-y-4">
        {/* Instant Neural Signal Bar */}
        <div className="flex items-center gap-2 px-1 overflow-x-auto no-scrollbar pb-1">
          {/* Neural Palette Toggle */}
          <button
            onClick={() => setShowFullPalette(!showFullPalette)}
            className={`flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 transition-all hover:bg-cyan-500/20 active:scale-90 ${showFullPalette ? 'bg-cyan-500 text-white shadow-[0_0_15px_rgba(6,182,212,0.5)]' : ''}`}
            title="Full Neural Palette"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>
          </button>

          {/* Forge App Action */}
          <button
            onClick={handleForgeApp}
            className="flex-shrink-0 h-10 px-4 flex items-center justify-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 transition-all hover:bg-emerald-500/20 active:scale-95 group shadow-sm"
            title="Forge Application Core"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="group-hover:rotate-12 transition-transform"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="7.5 4.21 12 6.81 16.5 4.21"/><polyline points="7.5 19.79 7.5 14.6 3 12"/><polyline points="21 12 16.5 14.6 16.5 19.79"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
            <span className="text-[10px] font-mono uppercase tracking-[0.2em]">Forge</span>
          </button>
          
          <div className="w-px h-6 bg-white/10 mx-1 flex-shrink-0"></div>

          {QUICK_SIGNALS.map(emoji => (
            <button
              key={emoji}
              onClick={() => handleInstantSignal(emoji)}
              disabled={isTyping}
              className={`flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-cyan-500/30 transition-all hover:scale-110 active:scale-95 ${isTyping ? 'opacity-30' : ''}`}
            >
              <span className="text-lg drop-shadow-[0_0_5px_rgba(255,255,255,0.3)]">{emoji}</span>
            </button>
          ))}
        </div>

        {/* Image Preview Overlay */}
        {selectedImage && (
          <div className="relative inline-block ml-4 group">
            <div className="w-20 h-20 rounded-xl overflow-hidden border-2 border-cyan-500 shadow-[0_0_15px_rgba(6,182,212,0.5)]">
               <img src={selectedImage.preview} alt="Selected" className="w-full h-full object-cover" />
            </div>
            <button 
              onClick={clearImage}
              className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full hover:bg-red-600 transition-colors shadow-lg z-20"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
          </div>
        )}

        <form 
          onSubmit={handleSubmit}
          className={`relative group bg-zinc-900/90 backdrop-blur-xl rounded-2xl border transition-all duration-500 overflow-hidden ${
             isTyping ? 'opacity-50 border-zinc-800' : `${THEME.border} focus-within:ring-1 focus-within:ring-cyan-500/50 shadow-2xl`
          }`}
        >
          <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center z-20">
            <button 
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isTyping}
              className="p-3 text-zinc-500 hover:text-cyan-400 transition-colors rounded-xl hover:bg-white/5"
              title="Upload Visual Memory"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.51a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
            </button>
          </div>

          <input 
            type="file"
            ref={fileInputRef}
            onChange={handleImageSelect}
            accept="image/*"
            className="hidden"
          />

          <input 
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Neural input for ${activeProfile}...`}
            disabled={isTyping}
            className="w-full bg-transparent pl-14 pr-14 py-5 outline-none text-white placeholder:text-zinc-600 font-light"
          />

          <button 
            type="submit"
            disabled={isTyping || (!input.trim() && !selectedImage)}
            className={`absolute right-3 top-1/2 -translate-y-1/2 p-3 rounded-xl transition-all duration-300 ${
              (input.trim() || selectedImage) && !isTyping 
                ? `bg-gradient-to-r ${THEME.primary} text-white shadow-lg` 
                : 'bg-zinc-800 text-zinc-600'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
          </button>
        </form>
        
        <div className="flex justify-between items-center px-2">
          <p className="text-[9px] text-zinc-600 font-mono uppercase tracking-[0.2em]">
            Neural Sync Active • Vision Core Ready
          </p>
          <div className="flex gap-4">
             <button 
               onClick={onStartVideoChat}
               className="flex items-center gap-2 text-[9px] text-cyan-400 font-mono uppercase tracking-widest hover:text-cyan-300 transition-colors"
             >
               <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse"></span>
               Live Feed
             </button>
          </div>
        </div>
      </div>
      
      <style>{`
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
};

export default ChatInterface;
