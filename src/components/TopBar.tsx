import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Download, Globe, Search } from 'lucide-react';
import { USER_PROFILE } from '../data/presets';
import { AlertItem, NavView } from '../types/downloader';
import { formatRelativeTimeFr } from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectView: (view: NavView) => void;
  onOpenWebsite: () => void;
  alerts: AlertItem[];
  onMarkAlertsRead: () => void;
}

export function TopBar({
  searchQuery,
  onSearchChange,
  onSelectView,
  onOpenWebsite,
  alerts,
  onMarkAlertsRead,
}: TopBarProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const unreadCount = alerts.filter((a) => !a.read).length;

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    }
    if (popoverOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [popoverOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSelectView('search');
  };

  return (
    <header className="h-16 px-4 sm:px-8 flex items-center justify-between gap-4 border-b border-[#192237] bg-[#0b1326]/90 backdrop-blur sticky top-0 z-20 shrink-0">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onSelectView('dashboard')}
          className="md:hidden w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0"
          aria-label="Accueil OmniDownloader"
        >
          <Download className="w-4 h-4" />
        </button>

        <form onSubmit={handleSearchSubmit} className="relative w-full max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher des fichiers, tâches..."
            aria-label="Rechercher des fichiers et tâches"
            className="w-full min-h-[40px] bg-[#131b2e] text-slate-100 placeholder-slate-500 text-sm rounded-xl pl-10 pr-4 py-2 border border-[#192237] focus:outline-none focus:border-blue-500 transition-colors"
          />
        </form>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenWebsite}
          className="md:hidden inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#131b2e] border border-[#192237] text-xs font-semibold text-slate-300 hover:text-white"
        >
          <Globe className="w-3.5 h-3.5 text-blue-400" />
          <span>Site</span>
        </button>

        <PWAInstallButton
          onOpenSoftware={() => onSelectView('software')}
          className="hidden sm:inline-flex items-center gap-2 min-h-[40px] px-3 py-2 rounded-xl bg-[#131b2e] border border-[#192237] hover:border-blue-500/40 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap"
        />

        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setPopoverOpen((prev) => !prev)}
            aria-label="Notifications et alertes"
            className="relative w-10 h-10 rounded-xl bg-[#131b2e] border border-[#192237] hover:border-blue-500/40 text-slate-300 hover:text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-[10px] font-mono font-semibold text-white flex items-center justify-center tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {popoverOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#131b2e] border border-[#222b42] shadow-2xl overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-[#192237] flex items-center justify-between">
                <span className="text-sm font-semibold text-white">Alertes récentes</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAlertsRead}
                    className="text-xs text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Tout lire</span>
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-[#192237]">
                {alerts.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    Aucune alerte enregistrée.
                  </div>
                ) : (
                  alerts.slice(0, 5).map((alert) => (
                    <div key={alert.id} className="px-4 py-3 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-100 truncate">
                          {alert.title}
                        </span>
                        <span className="font-mono tabular-nums text-[10px] text-slate-500 shrink-0">
                          {formatRelativeTimeFr(alert.timestamp)}
                        </span>
                      </div>
                      <p className="text-slate-400 leading-relaxed">{alert.message}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="p-2.5 border-t border-[#192237] bg-[#0b1326]/60">
                <button
                  type="button"
                  onClick={() => {
                    setPopoverOpen(false);
                    onSelectView('alerts');
                  }}
                  className="w-full py-2 rounded-xl text-xs font-semibold text-blue-400 hover:bg-[#192237] transition-colors"
                >
                  Voir tout le journal d’alertes
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelectView('settings')}
          aria-label="Profil et paramètres"
          className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          {avatarError ? (
            <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-[#192237] flex items-center justify-center text-xs font-semibold text-blue-300">
              AM
            </div>
          ) : (
            <img
              src={USER_PROFILE.avatarSrc}
              alt={USER_PROFILE.name}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="w-9 h-9 rounded-xl object-cover border border-[#192237]"
            />
          )}
        </button>
      </div>
    </header>
  );
}
