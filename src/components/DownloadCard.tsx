import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Film,
  HardDrive,
  Music,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { DownloadCategory, DownloadTask } from '../types/downloader';
import { formatBytesFr, formatEtaFr, formatSpeedFr } from '../utils/format';

interface DownloadCardProps {
  task: DownloadTask;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onDelete: (id: string) => void;
  onVerify?: (id: string) => void;
}

function CategoryIcon({ category }: { category: DownloadCategory }) {
  switch (category) {
    case 'video':
      return <Film className="w-5 h-5 text-blue-400" />;
    case 'audio':
      return <Music className="w-5 h-5 text-emerald-400" />;
    case 'iso':
      return <HardDrive className="w-5 h-5 text-amber-400" />;
    case 'doc':
      return <FileText className="w-5 h-5 text-purple-400" />;
  }
}

export function DownloadCard({
  task,
  onPause,
  onResume,
  onDelete,
  onVerify,
}: DownloadCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [copiedSha, setCopiedSha] = useState(false);

  const pct =
    task.totalBytes > 0
      ? Math.min(100, Math.round((task.downloadedBytes / task.totalBytes) * 100))
      : task.status === 'completed'
        ? 100
        : 0;
  const remainingBytes = Math.max(0, task.totalBytes - task.downloadedBytes);

  const isCompleted = task.status === 'completed';
  const isPaused = task.status === 'paused';
  const isError = task.status === 'error';
  const isQueued = task.status === 'queued';
  const isActive = task.status === 'active';

  const iconContainerClass =
    task.category === 'audio'
      ? 'bg-emerald-600/15 border-emerald-500/30'
      : task.category === 'iso'
        ? 'bg-amber-600/15 border-amber-500/30'
        : task.category === 'doc'
          ? 'bg-purple-600/15 border-purple-500/30'
          : 'bg-blue-600/15 border-blue-500/30';

  const progressFillClass = isError
    ? 'bg-red-500'
    : isPaused
      ? 'bg-amber-500'
      : isCompleted
        ? 'bg-emerald-500'
        : task.category === 'audio'
          ? 'bg-gradient-to-r from-emerald-600 to-emerald-400'
          : 'bg-gradient-to-r from-blue-600 to-blue-400';

  const sparkBars = task.speedHistory.length > 0 ? task.speedHistory : [0];
  const maxSpark = Math.max(1, ...sparkBars);

  const handleCopySha = async () => {
    if (!task.sha256) return;
    try {
      await navigator.clipboard.writeText(task.sha256);
      setCopiedSha(true);
      window.setTimeout(() => setCopiedSha(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <article
      className={`bg-[#131b2e] border rounded-2xl p-5 shadow-lg transition-colors ${
        isError
          ? 'border-red-500/40'
          : isCompleted
            ? 'border-emerald-500/30'
            : 'border-[#192237] hover:border-blue-500/40'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-3">
        <div className="flex items-center gap-4 min-w-0">
          <div
            className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${iconContainerClass}`}
          >
            <CategoryIcon category={task.category} />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-white text-base truncate">
              {task.filename}
            </h3>
            <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{task.sourceLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                {formatBytesFr(task.downloadedBytes)}
                {task.totalBytes > 0 ? ` / ${formatBytesFr(task.totalBytes)}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              {isActive && (
                <span className="text-blue-400 font-medium font-mono tabular-nums">
                  {formatEtaFr(remainingBytes, task.speedBytesPerSec)}
                </span>
              )}
              {isPaused && <span className="text-amber-400 font-medium">En pause</span>}
              {isQueued && <span className="text-slate-300 font-medium">En file d’attente</span>}
              {isCompleted && (
                <span className="text-emerald-400 font-medium inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{task.verified ? 'Vérifié SHA-256' : 'Terminé'}</span>
                </span>
              )}
              {isError && (
                <span className="text-red-400 font-medium inline-flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Interrompu</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isCompleted ? (
            <a
              href={`/api/downloads/${encodeURIComponent(task.id)}/file`}
              download={task.filename}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Enregistrer</span>
            </a>
          ) : isError ? (
            <button
              type="button"
              onClick={() => onResume(task.id)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Relancer</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => (isActive ? onPause(task.id) : onResume(task.id))}
              aria-label={isActive ? `Suspendre ${task.filename}` : `Reprendre ${task.filename}`}
              className="w-10 h-10 rounded-xl bg-[#192237] hover:bg-[#222b42] border border-[#222b42] text-slate-200 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {isActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => setDetailsOpen((prev) => !prev)}
            aria-label={`Détails techniques pour ${task.filename}`}
            className="w-10 h-10 rounded-xl bg-[#192237] hover:bg-[#222b42] border border-[#222b42] text-slate-300 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {detailsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onDelete(task.id)}
            aria-label={`Supprimer ${task.filename}`}
            className="w-10 h-10 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isError && task.errorMessage && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-red-950/50 border border-red-500/25 text-xs text-red-200">
          {task.errorMessage}
        </div>
      )}

      <div className="space-y-2 mt-3">
        <div className="flex items-center justify-between text-xs">
          <span
            className={`font-semibold font-mono tabular-nums ${
              isActive
                ? 'text-blue-400'
                : isCompleted
                  ? 'text-emerald-400'
                  : 'text-slate-400'
            }`}
          >
            {isActive
              ? formatSpeedFr(task.speedBytesPerSec)
              : isCompleted
                ? 'Fichier prêt sur le serveur'
                : '0,0 Mo/s'}
          </span>
          <span className="text-slate-300 font-mono tabular-nums font-medium">
            {pct}%
          </span>
        </div>

        <div className="w-full bg-[#0b1326] h-2 rounded-full overflow-hidden border border-[#222b42]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${progressFillClass}`}
            style={{ width: `${pct}%` }}
          />
        </div>

        {isActive && (
          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
            <span>Débit en temps réel (dernières mesures)</span>
            <div className="flex items-end gap-1 h-4" aria-hidden="true">
              {sparkBars.map((val, idx) => {
                const heightPct = Math.max(20, Math.round((val / maxSpark) * 100));
                return (
                  <span
                    key={idx}
                    className="w-1 bg-blue-500/80 rounded-t transition-all"
                    style={{ height: `${heightPct}%` }}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      {detailsOpen && (
        <div className="mt-4 pt-3 border-t border-[#192237] text-xs space-y-2 text-slate-400">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <span className="text-slate-500">URL source</span>
            <span className="font-mono text-slate-300 truncate max-w-md">{task.url}</span>
          </div>

          {task.resolvedUrl && task.resolvedUrl !== task.url && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-slate-500">URL résolue</span>
              <span className="font-mono text-blue-300 truncate max-w-md">
                {task.resolvedUrl}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-500">Diagnostic</span>
            <span className="font-mono tabular-nums text-slate-300">
              {task.httpStatus ? `HTTP ${task.httpStatus}` : 'En attente'} ·{' '}
              {task.contentType || 'binaire'} · {task.retryCount} reprise(s)
            </span>
          </div>

          {isCompleted && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="font-mono text-[11px] text-slate-400 truncate max-w-sm">
                {task.sha256 ? `SHA-256 : ${task.sha256}` : 'Empreinte non calculée'}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                {task.sha256 && (
                  <button
                    type="button"
                    onClick={handleCopySha}
                    className="px-2.5 py-1 rounded-lg bg-[#192237] hover:bg-[#222b42] text-slate-200 inline-flex items-center gap-1"
                  >
                    {copiedSha ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedSha ? 'Copié' : 'Copier SHA-256'}</span>
                  </button>
                )}
                {onVerify && (
                  <button
                    type="button"
                    onClick={() => onVerify(task.id)}
                    className="px-2.5 py-1 rounded-lg bg-[#192237] hover:bg-[#222b42] text-emerald-400 inline-flex items-center gap-1"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Revérifier</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
