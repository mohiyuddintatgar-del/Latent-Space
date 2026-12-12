// Simulation Badge component
import React from 'react';
import { ShieldAlert } from 'lucide-react';

export function SimulationBadge() {
  return (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
      <ShieldAlert className="w-3.5 h-3.5" />
      <span>Simulation</span>
    </div>
  );
}
