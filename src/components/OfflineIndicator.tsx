import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 md:bottom-5 left-4 z-50 flex items-center gap-2.5 bg-amber-950/95 border border-amber-500/40 text-amber-200 px-4 py-2.5 rounded-xl shadow-xl text-xs font-medium"
    >
      <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
      <span>Mode hors-ligne actif · L’interface et vos fichiers en cache restent accessibles.</span>
    </div>
  );
}
