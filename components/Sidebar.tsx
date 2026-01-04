
import React from 'react';
import { THEME } from '../constants';
import { ChatSession } from '../types';
import Logo from './Logo';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: ChatSession[];
  currentSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onExit: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ 
  isOpen, 
  onClose, 
  sessions, 
  currentSessionId, 
  onSelectSession, 
  onNewChat,
  onDeleteSession,
  onExit
}) => {

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    if (diff < 86400000) return 'Today';
    if (diff < 172800000) return 'Yesterday';
    return date.toLocaleDateString();
  };

  return (
    <>
      <div 
        className={`fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] transition-opacity duration-500 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />

      <aside 
        className={`fixed top-0 left-0 h-full w-[300px] z-[101] bg-[#070707] border-r border-white/5 backdrop-blur-2xl transition-transform duration-500 ease-in-out transform ${isOpen ? 'translate-x-0' : '-translate-x-full'} flex flex-col`}
      >
        <div className="p-6 border-b border-white/5 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Logo size={24} />
            <h2 className="text-xs font-mono uppercase tracking-widest text-zinc-400">Neural Memory</h2>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-zinc-500 hover:text-white transition-colors hover:bg-white/5 rounded-lg"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2">
          <button 
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-white/5 bg-zinc-900/50 hover:bg-zinc-800 transition-all text-sm group"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-zinc-500 group-hover:text-white"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
            <span className="text-zinc-300">New Neural Sync</span>
          </button>

          <div className="pt-6">
            <h3 className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest px-4 mb-4">Neural Vault Fragments</h3>
            {sessions.length === 0 ? (
              <div className="px-4 py-8 text-center text-zinc-600 text-[10px] font-mono">
                VAULT EMPTY • NO ACTIVE SYNC
              </div>
            ) : (
              sessions.sort((a, b) => b.updatedAt - a.updatedAt).map(session => (
                <div key={session.id} className="group relative mb-1">
                  <button 
                    onClick={() => {
                      onSelectSession(session.id);
                      onClose();
                    }}
                    className={`w-full text-left pl-4 pr-12 py-3 rounded-xl transition-all border ${
                      currentSessionId === session.id 
                        ? 'border-white/10 bg-white/5' 
                        : 'border-transparent hover:bg-zinc-900/50'
                    }`}
                  >
                    <div className={`text-sm truncate flex items-center gap-2 ${
                      currentSessionId === session.id ? 'text-white' : 'text-zinc-400 group-hover:text-zinc-200'
                    }`}>
                      {(!session.title || session.title.endsWith('...')) && currentSessionId === session.id ? (
                        <span className="flex items-center gap-2 opacity-60">
                          <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse"></span>
                          <span className="text-[10px] font-mono uppercase tracking-widest italic">Synthesizing...</span>
                        </span>
                      ) : (
                        session.title || 'Untitled Node'
                      )}
                    </div>
                    <div className="text-[9px] text-zinc-600 font-mono mt-1 flex items-center gap-2">
                      <span className="opacity-50">STAMP</span>
                      <span>{formatDate(session.updatedAt)}</span>
                    </div>
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(session.id);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 opacity-0 group-hover:opacity-100 hover:text-red-400 text-zinc-600 transition-all"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/></svg>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="p-4 border-t border-white/5">
          <button 
            onClick={onExit}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white transition-all text-xs font-bold uppercase tracking-widest"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
            Purge Neural Vault
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
