import React from 'react';
import {
  AlertCircle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Info,
  Trash2,
} from 'lucide-react';
import { AlertItem } from '../types/downloader';
import { formatRelativeTimeFr } from '../utils/format';

interface AlertsViewProps {
  alerts: AlertItem[];
  onMarkAllRead: () => void;
  onClearAll: () => void;
}

export function AlertsView({
  alerts,
  onMarkAllRead,
  onClearAll,
}: AlertsViewProps) {
  const renderIcon = (type: AlertItem['type']) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />;
      case 'warning':
        return <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />;
      default:
        return <Info className="w-5 h-5 text-blue-400 shrink-0" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Centre d’alertes</h1>
          <p className="text-xs text-slate-400 mt-1">
            Journal temps réel des événements du moteur Express et des vérifications d’intégrité.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onMarkAllRead}
            disabled={alerts.every((a) => a.read)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#131b2e] hover:bg-[#192237] disabled:opacity-40 border border-[#222b42] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Tout marquer comme lu</span>
          </button>
          <button
            type="button"
            onClick={onClearAll}
            disabled={alerts.length === 0}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#131b2e] hover:bg-red-950/50 disabled:opacity-40 border border-[#222b42] hover:border-red-500/40 text-xs font-semibold text-slate-300 hover:text-red-300 inline-flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>Vider</span>
          </button>
        </div>
      </div>

      {alerts.length === 0 ? (
        <div className="bg-[#131b2e] border border-[#192237] rounded-2xl p-10 text-center space-y-2">
          <Bell className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm font-semibold text-white">Aucune alerte active</p>
          <p className="text-xs text-slate-400">
            Les notifications de téléchargement et de sécurité apparaîtront ici.
          </p>
        </div>
      ) : (
        <div className="bg-[#131b2e] border border-[#192237] rounded-2xl divide-y divide-[#192237] overflow-hidden">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={`p-4 sm:p-5 flex items-start justify-between gap-4 ${
                alert.read ? 'opacity-75' : 'bg-blue-600/[0.03]'
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                {renderIcon(alert.type)}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">
                      {alert.title}
                    </h3>
                    {!alert.read && (
                      <span className="text-[11px] font-medium text-blue-400">
                        Nouveau
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {alert.message}
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                {formatRelativeTimeFr(alert.timestamp)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
