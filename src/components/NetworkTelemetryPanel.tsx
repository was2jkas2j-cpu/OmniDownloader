import React from 'react';
import {
  ChevronRight,
  FolderOpen,
  Gauge,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import { DiskUsageInfo, EngineSettings } from '../types/downloader';
import { formatBytesFr, formatSpeedFr } from '../utils/format';

interface NetworkTelemetryPanelProps {
  diskUsage: DiskUsageInfo;
  settings: EngineSettings;
  aggregateSpeedBytes: number;
  activeCount: number;
  latencyMs: number;
  onOpenTargetFolder: () => void;
  onCycleRateLimit: () => void;
}

export function NetworkTelemetryPanel({
  diskUsage,
  settings,
  aggregateSpeedBytes,
  activeCount,
  latencyMs,
  onOpenTargetFolder,
  onCycleRateLimit,
}: NetworkTelemetryPanelProps) {
  const usedPct =
    diskUsage.quotaBytes > 0
      ? Math.min(100, Math.max(1, (diskUsage.usedBytes / diskUsage.quotaBytes) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <section className="bg-[#131b2e] border border-[#192237] rounded-2xl p-5 shadow-lg space-y-5">
        <h2 className="font-bold text-sm text-white tracking-wide">
          État Réseau & Disque
        </h2>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Stockage Destination</span>
            <span className="text-white font-semibold font-mono tabular-nums">
              {formatBytesFr(diskUsage.usedBytes)} / {settings.diskQuotaGb} Go
            </span>
          </div>
          <div className="w-full bg-[#0b1326] h-2 rounded-full overflow-hidden border border-[#222b42]">
            <div
              className="bg-blue-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${usedPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
            <span className="font-mono tabular-nums">
              {diskUsage.fileCount} fichier{diskUsage.fileCount > 1 ? 's' : ''} localement
            </span>
            <span>Dossier confiné</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[#0b1326] border border-[#192237] rounded-xl p-3.5">
            <span className="text-[11px] text-slate-400 block">Bande Passante</span>
            <span className="text-base font-bold text-white font-mono tabular-nums mt-1 block">
              {formatSpeedFr(aggregateSpeedBytes)}
            </span>
            <span className="text-[11px] text-emerald-400 mt-1 block font-mono tabular-nums">
              {activeCount} flux actif{activeCount > 1 ? 's' : ''}
            </span>
          </div>

          <div className="bg-[#0b1326] border border-[#192237] rounded-xl p-3.5">
            <span className="text-[11px] text-slate-400 block">Latence Serveur</span>
            <span className="text-base font-bold text-white font-mono tabular-nums mt-1 block">
              {latencyMs} ms
            </span>
            <span className="text-[11px] text-emerald-400 inline-flex items-center gap-1 mt-1">
              <Wifi className="w-3 h-3" />
              <span>Stable</span>
            </span>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={onOpenTargetFolder}
            className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-[#0b1326] hover:bg-[#192237] border border-[#192237] text-slate-200 text-xs font-semibold flex items-center justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <span className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-blue-400" />
              <span>Ouvrir le dossier cible</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-500" />
          </button>

          <button
            type="button"
            onClick={onCycleRateLimit}
            className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-[#0b1326] hover:bg-[#192237] border border-[#192237] text-slate-200 text-xs font-semibold flex items-center justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <span className="flex items-center gap-2">
              <Gauge className="w-4 h-4 text-amber-400" />
              <span>Limiteur de débit</span>
            </span>
            <span className="text-blue-400 font-mono tabular-nums font-medium">
              {settings.rateLimitMBps === 0 ? 'Illimité' : `${settings.rateLimitMBps} Mo/s`}
            </span>
          </button>
        </div>
      </section>

      <section className="bg-[#131b2e] border border-[#192237] rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-sm text-white tracking-wide">
            Sécurité & Infrastructure
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            <span>Vérifié</span>
          </span>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-slate-400">Validation URL & Anti-SSRF</span>
            <span className="font-medium text-emerald-400">Actif</span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-slate-400">Confinement répertoire cible</span>
            <span className="font-medium text-blue-400">Protégé</span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-slate-400">Empreinte SHA-256 auto</span>
            <span className="font-medium text-white">
              {settings.autoVerifySha256 ? 'Activée' : 'Manuelle'}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
