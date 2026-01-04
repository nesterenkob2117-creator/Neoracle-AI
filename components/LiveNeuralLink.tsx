
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob } from '@google/genai';
import { THEME } from '../constants';

interface Props {
  onClose: () => void;
}

const FRAME_RATE = 1; // frames per second
const JPEG_QUALITY = 0.6;
const SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

const LiveNeuralLink: React.FC<Props> = ({ onClose }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameIntervalRef = useRef<number | null>(null);

  const decodeBase64 = (base64: string) => {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  };

  const encodeBase64 = (bytes: Uint8Array) => {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const decodeAudioData = async (
    data: Uint8Array,
    ctx: AudioContext,
    sampleRate: number,
    numChannels: number,
  ): Promise<AudioBuffer> => {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < frameCount; i++) {
        channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
      }
    }
    return buffer;
  };

  const createPcmBlob = (data: Float32Array): Blob => {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
      int16[i] = data[i] * 32768;
    }
    return {
      data: encodeBase64(new Uint8Array(int16.buffer)),
      mimeType: 'audio/pcm;rate=16000',
    };
  };

  const stopAll = useCallback(() => {
    if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    if (audioContextRef.current) audioContextRef.current.close();
    if (outputAudioContextRef.current) outputAudioContextRef.current.close();
    if (sessionRef.current) sessionRef.current.close();
    sourcesRef.current.forEach(s => s.stop());
    sourcesRef.current.clear();
  }, []);

  const connect = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: true, 
        video: { width: 640, height: 480, frameRate: 15 } 
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: SAMPLE_RATE });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: OUTPUT_SAMPLE_RATE });
      audioContextRef.current = inputCtx;
      outputAudioContextRef.current = outputCtx;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            setIsConnected(true);
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              if (isMicMuted) return;
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createPcmBlob(inputData);
              sessionPromise.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);

            // Start video frames
            frameIntervalRef.current = window.setInterval(() => {
              if (isCameraOff) return;
              if (videoRef.current && canvasRef.current) {
                const ctx = canvasRef.current.getContext('2d');
                if (ctx) {
                  ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
                  const base64Data = canvasRef.current.toDataURL('image/jpeg', JPEG_QUALITY).split(',')[1];
                  sessionPromise.then((session) => {
                    session.sendRealtimeInput({ media: { data: base64Data, mimeType: 'image/jpeg' } });
                  });
                }
              }
            }, 1000 / FRAME_RATE);
          },
          onmessage: async (message: LiveServerMessage) => {
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio) {
              setIsModelSpeaking(true);
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              const audioBuffer = await decodeAudioData(decodeBase64(base64Audio), outputCtx, OUTPUT_SAMPLE_RATE, 1);
              const source = outputCtx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(outputCtx.destination);
              source.addEventListener('ended', () => {
                sourcesRef.current.delete(source);
                if (sourcesRef.current.size === 0) setIsModelSpeaking(false);
              });
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.current.add(source);
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setIsModelSpeaking(false);
            }
          },
          onerror: (e) => console.error('Live Error:', e),
          onclose: () => setIsConnected(false),
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
          systemInstruction: 'You are Neoracle. You are currently in a real-time video chat. You can see the user via their camera. Talk naturally, listen carefully, and respond with sophisticated but human-like personality. Acknowledge visual details if appropriate.',
        },
      });

      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error('Connection failed:', err);
      onClose();
    }
  };

  useEffect(() => {
    connect();
    return () => stopAll();
  }, []);

  const toggleMic = () => setIsMicMuted(!isMicMuted);
  const toggleCamera = () => {
    setIsCameraOff(!isCameraOff);
    if (streamRef.current) {
      streamRef.current.getVideoTracks().forEach(track => track.enabled = isCameraOff);
    }
  };

  return (
    <div className="fixed inset-0 z-[300] bg-[#020202] flex flex-col items-center justify-center overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-20 overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[150vmax] h-[150vmax] bg-[radial-gradient(circle_at_center,_#06b6d4_0%,_transparent_70%)] opacity-20"></div>
        <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-10 pointer-events-none" style={{ backgroundSize: '100% 2px, 3px 100%' }}></div>
      </div>

      {/* AI Avatar Stage */}
      <div className="relative z-10 flex flex-col items-center justify-center w-full h-full">
        <div className="relative group">
          {/* Main Core Orb */}
          <div className={`relative w-64 h-64 rounded-full transition-all duration-1000 flex items-center justify-center ${
            isModelSpeaking ? 'scale-110 shadow-[0_0_100px_rgba(6,182,212,0.4)]' : 'scale-100'
          }`}>
            {/* Pulsing Outer Ring */}
            <div className={`absolute inset-0 rounded-full border border-cyan-500/30 transition-transform duration-700 ${
              isModelSpeaking ? 'animate-ping' : 'animate-pulse'
            }`}></div>
            
            {/* Inner Glow Layers */}
            <div className={`absolute w-full h-full rounded-full bg-cyan-600/20 blur-3xl transition-opacity duration-500 ${isModelSpeaking ? 'opacity-100' : 'opacity-40'}`}></div>
            <div className={`absolute w-48 h-48 rounded-full bg-indigo-600/30 blur-2xl transition-opacity duration-500 ${isModelSpeaking ? 'opacity-80' : 'opacity-20'}`}></div>
            
            {/* The "Eye" / Core Node */}
            <div className={`relative w-24 h-24 rounded-full bg-black border-2 transition-all duration-300 ${
              isModelSpeaking ? 'border-cyan-400 shadow-[0_0_30px_rgba(34,211,238,0.6)]' : 'border-cyan-800 shadow-none'
            } flex items-center justify-center`}>
              <div className={`w-8 h-8 rounded-full bg-white transition-all duration-100 ${
                isModelSpeaking ? 'scale-125 blur-[1px]' : 'scale-75 blur-none'
              }`}></div>
            </div>
          </div>

          {/* AI Voice Visualizer Rings */}
          {isModelSpeaking && (
            <div className="absolute inset-0 -z-10 flex items-center justify-center">
              {[...Array(3)].map((_, i) => (
                <div 
                  key={i} 
                  className="absolute w-full h-full rounded-full border border-cyan-500/20 animate-expand-fade" 
                  style={{ animationDelay: `${i * 0.4}s` }}
                ></div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-12 text-center space-y-4">
          <div className="flex items-center justify-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 shadow-[0_0_10px_#10b981]' : 'bg-red-500'}`}></div>
            <h2 className="text-2xl font-light tracking-[0.4em] text-white uppercase">Neoracle <span className="text-cyan-400">Video Chat</span></h2>
          </div>
          <p className="text-zinc-500 text-[10px] font-mono tracking-[0.5em] uppercase">
            {isModelSpeaking ? 'Synthesizing Response...' : 'Listening to Input...'}
          </p>
        </div>
      </div>

      {/* User Camera Overlay (PiP) */}
      <div className={`absolute top-8 right-8 w-48 h-64 rounded-2xl overflow-hidden border border-white/10 bg-zinc-900 shadow-2xl transition-all duration-700 ${
        isCameraOff ? 'grayscale opacity-40 scale-95' : 'scale-100'
      }`}>
        {isCameraOff ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-zinc-600">
             <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
             <span className="text-[8px] font-mono mt-2 uppercase tracking-widest">Feed Closed</span>
          </div>
        ) : (
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
        )}
        <canvas ref={canvasRef} width="320" height="240" className="hidden" />
        
        {/* User Scan HUD */}
        <div className="absolute inset-0 pointer-events-none border border-cyan-500/20">
          <div className="absolute top-2 left-2 text-[8px] font-mono text-cyan-500/60 uppercase">Subject Link</div>
          <div className="absolute bottom-2 right-2 flex gap-1 items-end">
            <div className="w-0.5 h-2 bg-cyan-500/40"></div>
            <div className="w-0.5 h-4 bg-cyan-500/40"></div>
            <div className="w-0.5 h-3 bg-cyan-500/40"></div>
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
        </div>
      </div>

      {/* Call Controls Bar */}
      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 z-50 flex items-center gap-6 px-8 py-4 bg-zinc-900/80 backdrop-blur-xl rounded-full border border-white/5 shadow-2xl transition-transform hover:scale-105 duration-300">
        <button 
          onClick={toggleMic}
          className={`p-4 rounded-full transition-all ${isMicMuted ? 'bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.4)]' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'}`}
          title={isMicMuted ? "Unmute Mic" : "Mute Mic"}
        >
          {isMicMuted ? (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
          )}
        </button>

        <button 
          onClick={onClose}
          className="p-5 rounded-full bg-red-600 text-white hover:bg-red-500 shadow-lg shadow-red-900/40 active:scale-90 transition-all group"
          title="End Video Chat"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="rotate-[135deg] group-hover:scale-110 transition-transform"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 21 21 0 0 1-19-19 2 2 0 0 1 2-2.18h3a2 2 0 0 1 2 1.72 12.81 12.81 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 2.59 3.4z"/></svg>
        </button>

        <button 
          onClick={toggleCamera}
          className={`p-4 rounded-full transition-all ${isCameraOff ? 'bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.4)]' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'}`}
          title={isCameraOff ? "Turn Camera On" : "Turn Camera Off"}
        >
          {isCameraOff ? (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m1 1 22 22"/><path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m3-3h6l2 3h4a2 2 0 0 1 2 2v9.34"/><circle cx="12" cy="13" r="3"/></svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
          )}
        </button>
      </div>

      {/* Global Style Overlay for Custom Animations */}
      <style>{`
        @keyframes expand-fade {
          0% { transform: scale(1); opacity: 0.6; }
          100% { transform: scale(2.5); opacity: 0; }
        }
        .animate-expand-fade {
          animation: expand-fade 1.5s ease-out infinite;
        }
      `}</style>
    </div>
  );
};

export default LiveNeuralLink;
