// Hold To Confirm SOS Button component
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { AlertCircle } from 'lucide-react';

export function HoldToConfirm({
  onTrigger,
  durationMs = 1200,
}: {
  onTrigger: () => void;
  durationMs?: number;
}) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const startTimeRef = useRef<number | null>(null);
  const animRef = useRef<number | null>(null);
  const triggeredRef = useRef(false);

  const startHold = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    if (triggeredRef.current) return;
    setHolding(true);
    startTimeRef.current = Date.now();
    triggeredRef.current = false;

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(50);
    }

    const loop = () => {
      if (!startTimeRef.current) return;
      const elapsed = Date.now() - startTimeRef.current;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(pct);

      if (pct < 100) {
        animRef.current = requestAnimationFrame(loop);
      } else if (!triggeredRef.current) {
        triggeredRef.current = true;
        setHolding(false);
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate([100, 50, 100]);
        }
        onTrigger();
      }
    };

    animRef.current = requestAnimationFrame(loop);
  };

  const cancelHold = () => {
    if (triggeredRef.current) return;
    setHolding(false);
    setProgress(0);
    startTimeRef.current = null;
    if (animRef.current) {
      cancelAnimationFrame(animRef.current);
    }
  };

  useEffect(() => {
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  const size = 220;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <div className="relative flex flex-col items-center justify-center my-8">
      {/* Pulsing radar rings behind button */}
      <div className="absolute w-[280px] h-[280px] rounded-full bg-rose-500/10 animate-ping pointer-events-none duration-1000" />
      <div className="absolute w-[340px] h-[340px] rounded-full bg-rose-500/5 animate-pulse pointer-events-none" />

      <div className="relative">
        <svg className="w-[220px] h-[220px] -rotate-90" viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="#141B30"
            stroke="rgba(255, 59, 78, 0.2)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="#FF3B4E"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>

        <button
          onMouseDown={startHold}
          onMouseUp={cancelHold}
          onMouseLeave={cancelHold}
          onTouchStart={startHold}
          onTouchEnd={cancelHold}
          aria-label="Hold for 1.2 seconds to trigger SOS emergency alert"
          className="absolute inset-4 rounded-full bg-gradient-to-b from-[#FF3B4E] to-[#D92B3C] text-white flex flex-col items-center justify-center shadow-[0_0_40px_rgba(255,59,78,0.4)] active:scale-95 transition-transform cursor-pointer select-none touch-none focus:outline-none focus:ring-4 focus:ring-rose-500/50"
        >
          <AlertCircle className="w-12 h-12 mb-1 animate-bounce" />
          <span className="text-2xl font-extrabold tracking-wider">SOS</span>
          <span className="text-[11px] font-medium tracking-wide text-rose-100 uppercase mt-1">
            {holding ? 'Hold 1.2s...' : 'Hold to Trigger'}
          </span>
        </button>
      </div>

      <p className="text-xs text-slate-400 mt-4 text-center max-w-[240px]">
        Press and hold for 1.2s to alert trusted responders. Double-tap protection active.
      </p>
    </div>
  );
}
