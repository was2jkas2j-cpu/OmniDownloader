import React, { useState } from 'react';
import { Download, Film, FileText, HardDrive, Music } from 'lucide-react';
import { MEDIA_PRESETS, MediaPresetCard } from '../data/presets';
import { DownloadCategory } from '../types/downloader';

interface MediaTrendsSectionProps {
  onDirectDownload: (presetId: string) => Promise<void>;
}

type CategoryFilter = 'all' | DownloadCategory;

export function MediaTrendsSection({ onDirectDownload }: MediaTrendsSectionProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [busyPreset, setBusyPreset] = useState<string | null>(null);

  const filterOptions: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'all', label: 'Tout' },
    { id: 'video', label: 'Vidéos 4K' },
    { id: 'audio', label: 'Audio FLAC' },
    { id: 'iso', label: 'Images ISO' },
    { id: 'doc', label: 'Documents' },
  ];

  const visibleCards =
    filter === 'all'
      ? MEDIA_PRESETS
      : MEDIA_PRESETS.filter((item) => item.category === filter);

  const handleDownload = async (presetId: string) => {
    setBusyPreset(presetId);
    try {
      await onDirectDownload(presetId);
    } finally {
      setBusyPreset(null);
    }
  };

  const renderFallbackIcon = (card: MediaPresetCard) => {
    switch (card.category) {
      case 'video':
        return <Film className="w-8 h-8 text-blue-400" />;
      case 'audio':
        return <Music className="w-8 h-8 text-emerald-400" />;
      case 'iso':
        return <HardDrive className="w-8 h-8 text-amber-400" />;
      case 'doc':
        return <FileText className="w-8 h-8 text-purple-400" />;
    }
  };

  const getHoverClasses = (accent: MediaPresetCard['accentColor']) => {
    switch (accent) {
      case 'blue':
        return 'hover:border-blue-500/50';
      case 'emerald':
        return 'hover:border-emerald-500/50';
      case 'amber':
        return 'hover:border-amber-500/50';
      case 'purple':
        return 'hover:border-purple-500/50';
    }
  };

  const getBtnHoverClasses = (accent: MediaPresetCard['accentColor']) => {
    switch (accent) {
      case 'blue':
        return 'hover:bg-blue-600';
      case 'emerald':
        return 'hover:bg-emerald-600';
      case 'amber':
        return 'hover:bg-amber-600';
      case 'purple':
        return 'hover:bg-purple-600';
    }
  };

  return (
    <section className="space-y-4 pt-6 border-t border-[#192237]">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-bold text-lg text-white">
            Tendances Multimédia & Ressources
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Sélection de fichiers prêts pour un téléchargement direct via le serveur Express.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filtrer les ressources multimédia"
          className="flex flex-wrap items-center gap-1.5 bg-[#131b2e] p-1 rounded-xl border border-[#192237]"
        >
          {filterOptions.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(opt.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {visibleCards.map((card) => (
          <article
            key={card.presetId}
            className={`bg-[#131b2e] border border-[#192237] rounded-2xl overflow-hidden shadow-lg group transition-colors ${getHoverClasses(
              card.accentColor
            )}`}
          >
            <div className="h-36 bg-[#060e20] relative overflow-hidden">
              {failedImages[card.presetId] ? (
                <div className="w-full h-full bg-gradient-to-br from-[#0b1326] to-[#192237] flex flex-col items-center justify-center gap-2">
                  {renderFallbackIcon(card)}
                </div>
              ) : (
                <img
                  src={card.imageSrc}
                  alt={card.filename}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [card.presetId]: true }))
                  }
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#131b2e] via-[#131b2e]/30 to-transparent" />
            </div>

            <div className="p-4 space-y-3">
              <div>
                <div className="text-[11px] text-slate-400 mb-1 flex items-center gap-1.5">
                  <span>{card.badgeLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{card.sizeDisplay}</span>
                </div>
                <h3 className="font-semibold text-white text-sm truncate">
                  {card.filename}
                </h3>
              </div>

              <p className="text-xs text-slate-400 line-clamp-2 min-h-[2.25rem]">
                {card.description}
              </p>

              <button
                type="button"
                disabled={busyPreset === card.presetId}
                onClick={() => handleDownload(card.presetId)}
                className={`w-full min-h-[40px] py-2 px-3 rounded-xl bg-[#192237] ${getBtnHoverClasses(
                  card.accentColor
                )} text-slate-200 hover:text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {busyPreset === card.presetId ? 'Lancement…' : 'Télécharger direct'}
                </span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
