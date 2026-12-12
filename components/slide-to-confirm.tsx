// Slide To Confirm component
'use client';

import React, { useState, useRef } from 'react';
import { ArrowRight, Check } from 'lucide-react';

export function SlideToConfirm({
  onConfirm,
  label = 'Slide to Resolve',
  color = 'bg-emerald-600',
}: {
  onConfirm: () => void;
  label?: string;
  color?: string;
}) {
  const [dragX, setDragX] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleTouchMove = (e: React.TouchEvent | React.MouseEvent) => {
    if (confirmed || !containerRef.current) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left - 28;
    const max = rect.width - 64;
    const clamped = Math.max(0, Math.min(x, max));
    setDragX(clamped);

    if (clamped >= max - 10) {
      setConfirmed(true);
      setDragX(max);
      onConfirm();
    }
  };

  const handleTouchEnd = () => {
    if (!confirmed) {
      setDragX(0);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-14 bg-[#0B1020] border border-white/10 rounded-2xl overflow-hidden flex items-center px-2 select-none"
    >
      <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-slate-300">
        {confirmed ? 'Confirmed!' : label}
      </div>
      <div
        onMouseMove={handleTouchMove}
        onMouseUp={handleTouchEnd}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ transform: `translateX(${dragX}px)` }}
        className={`absolute left-2 w-10 h-10 rounded-xl ${color} flex items-center justify-center text-white cursor-pointer shadow-lg transition-transform`}
      >
        {confirmed ? <Check className="w-5 h-5" /> : <ArrowRight className="w-5 h-5" />}
      </div>
    </div>
  );
}
