// Status Pill component
import React from 'react';

type StatusType = 'active' | 'resolved' | 'acknowledged' | 'en_route' | 'primary' | 'secondary' | 'amber' | 'teal' | 'blue';

export function StatusPill({ status, label }: { status: StatusType; label?: string }) {
  const styles: Record<StatusType, string> = {
    active: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    resolved: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    acknowledged: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    en_route: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    primary: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
    secondary: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    teal: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${styles[status] || styles.active}`}>
      {label || status.replace('_', ' ')}
    </span>
  );
}
