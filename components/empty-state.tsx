// Empty State component
import React from 'react';
import { ShieldCheck } from 'lucide-react';

export function EmptyState({ title, description, icon: Icon = ShieldCheck }: { title: string; description: string; icon?: any }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-16 h-16 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center mb-4">
        <Icon className="w-8 h-8" />
      </div>
      <h3 className="text-white font-bold text-lg mb-1">{title}</h3>
      <p className="text-slate-400 text-sm max-w-[260px]">{description}</p>
    </div>
  );
}
