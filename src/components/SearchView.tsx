import React from 'react';
import { Download, Search } from 'lucide-react';
import { MEDIA_PRESETS } from '../data/presets';
import { DownloadTask } from '../types/downloader';
import { DownloadCard } from './DownloadCard';

interface SearchViewProps {
  query: string;
  onQueryChange: (q: string) => void;
  tasks: DownloadTask[];
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onDelete: (id: string) => void;
  onDirectDownloadPreset: (presetId: string) => Promise<void>;
}

export function SearchView({
  query,
  onQueryChange,
  tasks,
  onPause,
  onResume,
  onDelete,
  onDirectDownloadPreset,
}: SearchViewProps) {
  const q = query.trim().toLowerCase();

  const matchedTasks = tasks.filter(
    (t) =>
      !q ||
      t.filename.toLowerCase().includes(q) ||
      t.sourceLabel.toLowerCase().includes(q) ||
      t.url.toLowerCase().includes(q)
  );

  const matchedPresets = MEDIA_PRESETS.filter(
    (p) =>
      !q ||
      p.filename.toLowerCase().includes(q) ||
      p.badgeLabel.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      <section className="bg-[#131b2e] border border-[#192237] rounded-2xl p-6 space-y-4">
        <div>
          <h1 className="text-xl font-bold text-white">Recherche unifiée</h1>
          <p className="text-xs text-slate-400 mt-1">
            Filtrez instantanément vos tâches actives, fichiers terminés et ressources du catalogue.
          </p>
        </div>

        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Nom de fichier, hôte distant, format (mp4, flac, iso, pdf)..."
            className="w-full min-h-[48px] bg-[#0b1326] border border-[#222b42] focus:border-blue-500 rounded-xl pl-12 pr-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none"
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold text-slate-300">
          Tâches correspondantes ({matchedTasks.length})
        </h2>
        {matchedTasks.length === 0 ? (
          <div className="bg-[#131b2e] border border-[#192237] rounded-2xl p-8 text-center text-sm text-slate-400">
            Aucune tâche ne correspond à votre recherche.
          </div>
        ) : (
          <div className="space-y-3">
            {matchedTasks.map((task) => (
              <DownloadCard
                key={task.id}
                task={task}
                onPause={onPause}
                onResume={onResume}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold text-slate-300">
          Ressources du catalogue ({matchedPresets.length})
        </h2>
        {matchedPresets.length === 0 ? (
          <div className="bg-[#131b2e] border border-[#192237] rounded-2xl p-8 text-center text-sm text-slate-400">
            Aucune ressource du catalogue ne correspond à cette requête.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matchedPresets.map((preset) => (
              <div
                key={preset.presetId}
                className="bg-[#131b2e] border border-[#192237] rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-xs text-slate-400">
                    {preset.badgeLabel} · {preset.sizeDisplay}
                  </div>
                  <div className="text-sm font-semibold text-white truncate mt-0.5">
                    {preset.filename}
                  </div>
                  <p className="text-xs text-slate-400 truncate mt-0.5">
                    {preset.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onDirectDownloadPreset(preset.presetId)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Télécharger</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
