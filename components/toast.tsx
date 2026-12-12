// Toast notification component
import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export function Toast({ message, type = 'info', onClose }: { message: string; type?: 'success' | 'error' | 'info'; onClose?: () => void }) {
  const styles = {
    success: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    error: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
    info: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  };

  const icons = {
    success: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
    error: <AlertCircle className="w-5 h-5 text-rose-400" />,
    info: <Info className="w-5 h-5 text-blue-400" />,
  };

  return (
    <div className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl border backdrop-blur-md shadow-xl animate-bounce ${styles[type]}`}>
      {icons[type]}
      <span className="text-sm font-medium">{message}</span>
      {onClose && (
        <button onClick={onClose} className="ml-2 text-current opacity-70 hover:opacity-100">
          ✕
        </button>
      )}
    </div>
  );
}
