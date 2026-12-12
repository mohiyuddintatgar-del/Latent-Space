// Theme Toggle component
'use client';

import React, { useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export function ThemeToggle() {
  const [dark, setDark] = useState(true);

  return (
    <button
      onClick={() => setDark(!dark)}
      aria-label="Toggle theme"
      className="p-2 rounded-xl bg-[#141B30] border border-white/10 text-slate-300 hover:text-white transition-colors"
    >
      {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-400" />}
    </button>
  );
}
