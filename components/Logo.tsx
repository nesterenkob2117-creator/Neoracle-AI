
import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
}

const Logo: React.FC<LogoProps> = ({ className = "", size = 40 }) => {
  return (
    <div 
      className={`relative flex items-center justify-center rounded-[25%] overflow-hidden ${className}`}
      style={{ 
        width: size, 
        height: size,
        background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
        boxShadow: '0 0 15px rgba(34, 211, 238, 0.4)',
        border: '2px solid rgba(34, 211, 238, 0.8)'
      }}
    >
      {/* Central Star Sparkle */}
      <svg 
        viewBox="0 0 100 100" 
        className="w-[60%] h-[60%] text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]"
        fill="currentColor"
      >
        <path d="M50 0 C52 40 60 48 100 50 C60 52 52 60 50 100 C48 60 40 52 0 50 C40 48 48 40 50 0 Z" />
      </svg>

      {/* Decorative Smaller Sparkles */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Top Left */}
        <div className="absolute top-[15%] left-[30%] w-[12%] h-[12%] text-white opacity-90">
           <svg viewBox="0 0 100 100" fill="currentColor"><rect x="40" y="0" width="20" height="100"/><rect x="0" y="40" width="100" height="20"/></svg>
        </div>
        {/* Top Right */}
        <div className="absolute top-[25%] right-[20%] w-[8%] h-[8%] text-white opacity-70">
           <svg viewBox="0 0 100 100" fill="currentColor"><rect x="40" y="0" width="20" height="100"/><rect x="0" y="40" width="100" height="20"/></svg>
        </div>
        {/* Bottom Left */}
        <div className="absolute bottom-[25%] left-[20%] w-[10%] h-[10%] text-white opacity-80">
           <svg viewBox="0 0 100 100" fill="currentColor"><rect x="40" y="0" width="20" height="100"/><rect x="0" y="40" width="100" height="20"/></svg>
        </div>
        {/* Bottom Right */}
        <div className="absolute bottom-[10%] right-[40%] w-[7%] h-[7%] text-white opacity-60">
           <svg viewBox="0 0 100 100" fill="currentColor"><rect x="40" y="0" width="20" height="100"/><rect x="0" y="40" width="100" height="20"/></svg>
        </div>
        {/* Middle Left */}
        <div className="absolute top-[50%] left-[10%] w-[8%] h-[8%] text-white opacity-50">
           <svg viewBox="0 0 100 100" fill="currentColor"><rect x="40" y="0" width="20" height="100"/><rect x="0" y="40" width="100" height="20"/></svg>
        </div>
      </div>
      
      {/* Internal Glow Overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(255,255,255,0.2)_0%,_transparent_70%)] pointer-events-none"></div>
    </div>
  );
};

export default Logo;
