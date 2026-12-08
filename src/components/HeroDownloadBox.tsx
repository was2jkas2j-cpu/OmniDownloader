import React, { useState } from 'react';
import {
  BookOpen,
  ClipboardPaste,
  Cloud,
  Code2,
  Download,
  HardDrive,
  Link2,
  Loader2,
  Upload,
  Youtube,
  Zap,
} from 'lucide-react';
import { QUICK_SAMPLE_LINKS } from '../data/presets';
import { formatSpeedFr } from '../utils/format';

interface HeroDownloadBoxProps {
  aggregateSpeedBytes: number;
  activeCount: number;
  onStartUrlInput: (rawInput: string) => Promise<void>;
  onStartPresetDownload: (presetId: string) => Promise<void>;
  onOpenTutorials: () => void;
  onNotify: (message: string, type?: 'success' | 'info' | 'error') => void;
}

export function HeroDownloadBox({
  aggregateSpeedBytes,
  activeCount,
  onStartUrlInput,
  onStartPresetDownload,
  onOpenTutorials,
  onNotify,
}: HeroDownloadBoxProps) {
  const [urlInput, setUrlInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        setUrlInput(text.trim());
        onNotify('Lien collé avec succès depuis le presse-papiers.', 'success');
        return;
      }
    } catch {
      // Fallback if clipboard permission is blocked inside iframe
    }
    const demoUrl = 'https://www.rfc-editor.org/rfc/rfc9110.txt';
    setUrlInput(demoUrl);
    onNotify('Lien d’exemple HTTPS inséré dans le champ.', 'info');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      onNotify('Veuillez coller un ou plusieurs liens de téléchargement valides.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await onStartUrlInput(trimmed);
      setUrlInput('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProtocolQuickAction = async (item: (typeof QUICK_SAMPLE_LINKS)[number]) => {
    if (item.sampleUrl) {
      setUrlInput(item.sampleUrl);
      onNotify(`${item.label} : lien prêt dans la barre de téléchargement.`, 'info');
    } else if (item.samplePresetId) {
      setSubmitting(true);
      try {
        await onStartPresetDownload(item.samplePresetId);
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const uriList =
      e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
    if (uriList && uriList.trim()) {
      setSubmitting(true);
      try {
        await onStartUrlInput(uriList.trim());
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const file = e.dataTransfer.files?.[0];
    if (file && file.size < 256 * 1024) {
      try {
        const text = await file.text();
        if (text.trim()) {
          setSubmitting(true);
          try {
            await onStartUrlInput(text.trim());
          } finally {
            setSubmitting(false);
          }
          return;
        }
      } catch {
        // Ignore unreadable dropped file
      }
    }

    onNotify('Glissez un lien ou un fichier texte contenant des URL.', 'info');
  };

  const getProtocolIcon = (label: string) => {
    if (label.includes('YouTube')) return <Youtube className="w-3.5 h-3.5" />;
    if (label.includes('GitHub')) return <Code2 className="w-3.5 h-3.5" />;
    if (label.includes('Archive')) return <HardDrive className="w-3.5 h-3.5" />;
    return <Cloud className="w-3.5 h-3.5" />;
  };

  return (
    <section
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`bg-gradient-to-br from-[#131b2e] to-[#192237] border rounded-2xl p-6 shadow-xl relative overflow-hidden transition-colors ${
        isDragging ? 'border-blue-400 ring-2 ring-blue-500/40' : 'border-[#222b42]'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <Zap className="w-4 h-4 text-blue-400 shrink-0" />
          <h1 className="text-sm font-semibold text-blue-400 tracking-wide">
            Collez un ou plusieurs liens pour un téléchargement instantané
          </h1>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-300 bg-[#0b1326]/70 px-3 py-1.5 rounded-lg border border-[#222b42] font-mono tabular-nums shrink-0">
          <span>
            {activeCount > 0
              ? `Moteur Express actif · ${formatSpeedFr(aggregateSpeedBytes)} / 125 000 To/s max`
              : 'Moteur Express prêt · 125 000 To/s max'}
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Link2 className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://github.com/utilisateur/depot, dropbox.com/..., drive.google.com/..., ou plusieurs liens..."
            aria-label="URL du fichier à télécharger"
            className="w-full min-h-[48px] bg-[#0b1326] text-slate-100 placeholder-slate-500 text-sm rounded-xl pl-11 pr-4 py-3 border border-[#222b42] focus:outline-none focus:border-blue-500 transition-colors shadow-inner"
          />
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handlePaste}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#192237] hover:bg-[#222b42] border border-[#222b42] text-slate-200 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <ClipboardPaste className="w-4 h-4" />
            <span>Coller</span>
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-lg shadow-blue-600/25 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>Télécharger</span>
          </button>
        </div>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-semibold text-slate-400 mr-1">Sources rapides :</span>
          {QUICK_SAMPLE_LINKS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleProtocolQuickAction(item)}
              title={item.hint}
              className={`px-3 py-1.5 rounded-lg bg-[#0b1326] hover:bg-[#131b2e] border border-[#222b42] ${item.colorClass} inline-flex items-center gap-1.5 transition-colors whitespace-nowrap`}
            >
              {getProtocolIcon(item.label)}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>Glisser-déposer ou Ctrl+V partout</span>
          </span>
          <button
            type="button"
            onClick={onOpenTutorials}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Tutoriels & vérifications</span>
          </button>
        </div>
      </div>
    </section>
  );
}
