import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastMessage } from '../types/downloader';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div
      className="fixed bottom-16 md:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2 pointer-events-none max-w-sm w-[calc(100%-2rem)]"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const borderClass =
          toast.type === 'error'
            ? 'bg-red-950/95 border-red-500/50'
            : toast.type === 'success'
              ? 'bg-[#131b2e]/95 border-emerald-500/40'
              : 'bg-[#131b2e]/95 border-blue-500/40';

        const icon =
          toast.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          ) : toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <Info className="w-5 h-5 text-blue-400 shrink-0" />
          );

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl border ${borderClass} text-white shadow-2xl flex items-center justify-between gap-3 text-sm backdrop-blur`}
          >
            <div className="flex items-center gap-3 min-w-0">
              {icon}
              <span className="leading-snug">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Fermer la notification"
              className="text-slate-400 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
