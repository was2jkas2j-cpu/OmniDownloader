import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Download,
  DownloadCloud,
  Globe,
  Laptop,
  LayoutDashboard,
  Search,
  Settings,
} from 'lucide-react';
import { USER_PROFILE } from '../data/presets';
import { NavView } from '../types/downloader';

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  onOpenWebsite: () => void;
  activeDownloadsCount: number;
  unreadAlertsCount: number;
}

export function Sidebar({
  activeView,
  onSelectView,
  onOpenWebsite,
  activeDownloadsCount,
  unreadAlertsCount,
}: SidebarProps) {
  const [avatarError, setAvatarError] = useState(false);

  const navItems: Array<{
    id: NavView;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      shortLabel: 'Accueil',
      icon: LayoutDashboard,
    },
    {
      id: 'search',
      label: 'Recherche',
      shortLabel: 'Recherche',
      icon: Search,
    },
    {
      id: 'downloads',
      label: 'Téléchargements',
      shortLabel: 'Tâches',
      icon: DownloadCloud,
      count: activeDownloadsCount > 0 ? activeDownloadsCount : undefined,
    },
    {
      id: 'alerts',
      label: 'Alertes',
      shortLabel: 'Alertes',
      icon: Bell,
      count: unreadAlertsCount > 0 ? unreadAlertsCount : undefined,
    },
    {
      id: 'tutorials',
      label: 'Tutoriels',
      shortLabel: 'Guide',
      icon: BookOpen,
    },
    {
      id: 'software',
      label: 'Logiciel Bureau',
      shortLabel: 'Logiciel',
      icon: Laptop,
    },
    {
      id: 'settings',
      label: 'Paramètres',
      shortLabel: 'Réglages',
      icon: Settings,
    },
  ];

  return (
    <>
      <aside className="hidden md:flex w-64 bg-[#060e20] border-r border-[#192237] flex-col justify-between shrink-0 select-none">
        <div>
          <div className="h-16 flex items-center px-6 gap-3 border-b border-[#192237]">
            <button
              type="button"
              onClick={() => onSelectView('dashboard')}
              className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
            >
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/25 shrink-0">
                <Download className="w-4 h-4" />
              </div>
              <span className="font-bold text-lg tracking-tight text-white whitespace-nowrap">
                OmniDownloader
              </span>
            </button>
          </div>

          <nav className="p-4 space-y-1.5" aria-label="Navigation principale">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`w-full min-h-[44px] flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-[#131b2e]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono tabular-nums text-xs px-1.5 py-0.5 rounded-md ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#131b2e] text-blue-400'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#192237] space-y-2.5">
          <button
            type="button"
            onClick={onOpenWebsite}
            className="w-full min-h-[38px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#0b1326] border border-[#192237] hover:border-blue-500/40 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
          >
            <Globe className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span>Voir le Site officiel</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('settings')}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-[#131b2e] border border-[#192237] hover:border-blue-500/40 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {avatarError ? (
              <div className="w-10 h-10 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-sm font-semibold text-blue-300 shrink-0">
                AM
              </div>
            ) : (
              <img
                src={USER_PROFILE.avatarSrc}
                alt={USER_PROFILE.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-10 h-10 rounded-lg object-cover border border-blue-500/30 shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white truncate">
                {USER_PROFILE.name}
              </div>
              <div className="text-xs text-blue-400 font-medium truncate">
                {USER_PROFILE.tier}
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#060e20]/95 backdrop-blur border-t border-[#192237] grid grid-cols-7 px-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                isActive ? 'text-blue-400' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
