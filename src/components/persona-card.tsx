// Persona Card component
import React from 'react';
import { User, Shield } from 'lucide-react';

export function PersonaCard({
  name,
  role,
  email,
  selected,
  onSelect,
}: {
  name: string;
  role: 'user' | 'responder';
  email: string;
  selected?: boolean;
  onSelect: () => void;
}) {
  return (
    <div
      onClick={onSelect}
      className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
        selected
          ? 'bg-blue-600/20 border-blue-500 shadow-[0_0_20px_rgba(76,141,255,0.3)]'
          : 'bg-[#141B30] border-white/10 hover:border-white/20'
      }`}
    >
      <div className="flex items-center gap-3">
        <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${
          role === 'responder' ? 'bg-indigo-500/20 text-indigo-400' : 'bg-rose-500/20 text-rose-400'
        }`}>
          {name[0]}
        </div>
        <div>
          <h4 className="font-bold text-white text-base">{name}</h4>
          <p className="text-xs text-slate-400">{email}</p>
        </div>
      </div>
      <span className={`text-xs px-2.5 py-1 rounded-full font-semibold uppercase tracking-wider ${
        role === 'responder' ? 'bg-indigo-500/10 text-indigo-400' : 'bg-rose-500/10 text-rose-400'
      }`}>
        {role}
      </span>
    </div>
  );
}
