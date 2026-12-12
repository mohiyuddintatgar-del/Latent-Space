// Battery Chip component
import React from 'react';
import { Battery, BatteryCharging, BatteryLow, BatteryMedium } from 'lucide-react';

export function BatteryChip({ pct = 100, charging = false }: { pct?: number; charging?: boolean }) {
  const isLow = pct <= 15;

  let Icon = Battery;
  if (isLow) Icon = BatteryLow;
  else if (pct < 50) Icon = BatteryMedium;
  else if (charging) Icon = BatteryCharging;

  return (
    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium border ${
      isLow
        ? 'bg-rose-500/10 text-rose-400 border-rose-500/30 animate-pulse'
        : 'bg-[#1B2440] text-slate-300 border-white/10'
    }`}>
      <Icon className={`w-3.5 h-3.5 ${isLow ? 'text-rose-400' : 'text-slate-400'}`} />
      <span>{pct}%</span>
      {isLow && <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-rose-400">Low</span>}
    </div>
  );
}
