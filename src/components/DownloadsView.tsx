import React, { useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { DownloadStatus, DownloadTask } from '../types/downloader';
import { DownloadCard } from './DownloadCard';

interface DownloadsViewProps {
  tasks: DownloadTask[];
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onDelete: (id: string) => void;
  onVerify: (id: string) => void;
  onPauseAll: () => void;
  onResumeAll: () => void;
  onRetryFailed: () => void;
  onClearCompleted: () => void;
}

type StatusFilter = 'all' | DownloadStatus;

export function DownloadsView({
  tasks,
  onPause,
  onResume,
  onDelete,
  onVerify,
  onPauseAll,
  onResumeAll,
  onRetryFailed,
  onClearCompleted,
}: DownloadsViewProps) {
  const [filter, setFilter] = useState<StatusFilter>('all');

  const filtered =
    filter === 'all' ? tasks : tasks.filter((t) => t.status === filter);

  const errorCount = tasks.filter((t) => t.status === 'error').length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;

  const tabs: Array<{ id: StatusFilter; label: string; count: number }> = [
    { id: 'all', label: 'Tous', count: tasks.length },
    {
      id: 'active',
      label: 'Actifs',
      count: tasks.filter((t) => t.status === 'active').length,
    },
    {
      id: 'paused',
      label: 'En pause',
      count: tasks.filter((t) => t.status === 'paused').length,
    },
    {
      id: 'completed',
      label: 'Terminés',
      count: completedCount,
    },
    {
      id: 'error',
      label: 'Erreurs',
      count: errorCount,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">
            Gestionnaire des téléchargements
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Suivi complet de la file Express, reprise sur coupure et récupération des fichiers terminés.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPauseAll}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#131b2e] hover:bg-[#192237] border border-[#222b42] text-xs font-semibold text-slate-200 transition-colors"
          >
            Tout suspendre
          </button>
          <button
            type="button"
            onClick={onResumeAll}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#131b2e] hover:bg-[#192237] border border-[#222b42] text-xs font-semibold text-slate-200 transition-colors"
          >
            Tout reprendre
          </button>
          {errorCount > 0 && (
            <button
              type="button"
              onClick={onRetryFailed}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Tout relancer ({errorCount})</span>
            </button>
          )}
          {completedCount > 0 && (
            <button
              type="button"
              onClick={onClearCompleted}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#131b2e] hover:bg-red-950/50 border border-[#222b42] hover:border-red-500/40 text-xs font-semibold text-slate-300 hover:text-red-300 inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Effacer terminés</span>
            </button>
          )}
        </div>
      </div>

      <div className="inline-flex flex-wrap items-center gap-1.5 bg-[#131b2e] p-1 rounded-xl border border-[#192237]">
        {tabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono tabular-nums opacity-80">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#131b2e] border border-[#192237] rounded-2xl p-10 text-center space-y-1.5">
          <p className="text-sm font-semibold text-white">
            Aucun téléchargement dans cette catégorie
          </p>
          <p className="text-xs text-slate-400">
            Collez une URL depuis le Dashboard ou lancez une ressource multimédia pour démarrer un transfert.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((task) => (
            <DownloadCard
              key={task.id}
              task={task}
              onPause={onPause}
              onResume={onResume}
              onDelete={onDelete}
              onVerify={onVerify}
            />
          ))}
        </div>
      )}
    </div>
  );
}
