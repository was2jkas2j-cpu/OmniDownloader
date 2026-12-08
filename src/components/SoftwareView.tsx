import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Laptop,
  Monitor,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { SITE_ASSETS } from '../data/presets';
import {
  DesktopPackageInfo,
  DesktopPlatform,
  SoftwareCatalogResponse,
  ToastMessage,
} from '../types/downloader';
import { formatBytesFr } from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';

interface SoftwareViewProps {
  onNotify: (message: string, type?: ToastMessage['type']) => void;
}

const PLATFORM_LABELS: Record<DesktopPlatform, string> = {
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux',
};

export function SoftwareView({ onNotify }: SoftwareViewProps) {
  const [catalog, setCatalog] = useState<SoftwareCatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/software/packages')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SoftwareCatalogResponse | null) => {
        if (active && data) {
          setCatalog(data);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopy = async (id: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      onNotify(`${label} copié dans le presse-papiers.`, 'success');
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onNotify('Impossible de copier automatiquement.', 'error');
    }
  };

  const handleDownloadPackage = (pkg: DesktopPackageInfo) => {
    const link = document.createElement('a');
    link.href = `/api/software/download/${encodeURIComponent(pkg.platform)}`;
    link.download = pkg.filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    onNotify(`Téléchargement lancé : ${pkg.filename}`, 'success');
  };

  return (
    <div className="space-y-8">
      <div className="bg-[#131b2e] border border-[#192237] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-blue-400">
            <span>OmniDownloader Desktop</span>
            <span className="text-slate-600">·</span>
            <span>Version {catalog?.version ?? '2.4.0'}</span>
            <span className="text-slate-600">·</span>
            <span>{catalog?.engineRating ?? '125 000 To/s max'}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
            Logiciel Bureau autonome & Application Web PWA
          </h1>

          <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
            Exécutez OmniDownloader directement sur votre ordinateur Windows, macOS ou
            Linux avec lanceur dédié, interface locale sur le port 4100, reprise HTTP
            Range et vérification cryptographique SHA-256 sans aucune dépendance externe.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {catalog?.packages?.[0] && (
              <button
                type="button"
                onClick={() => handleDownloadPackage(catalog.packages[0])}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Télécharger pour Windows (.zip)</span>
              </button>
            )}
            <PWAInstallButton
              alwaysVisible
              label="Installer l’Application PWA"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0b1326] border border-[#222b42] hover:border-blue-500/40 text-sm font-semibold text-slate-100 transition-colors"
            />
          </div>
        </div>

        <div className="lg:col-span-5">
          {previewError ? (
            <div className="aspect-video rounded-xl bg-[#060e20] border border-[#192237] flex flex-col items-center justify-center p-6 text-center space-y-2">
              <Monitor className="w-8 h-8 text-blue-400" />
              <p className="text-xs font-medium text-slate-300">
                OmniDownloader Desktop v2.4 · Windows · macOS · Linux
              </p>
            </div>
          ) : (
            <img
              src={SITE_ASSETS.desktopImage}
              alt="Aperçu du logiciel OmniDownloader Desktop"
              referrerPolicy="no-referrer"
              onError={() => setPreviewError(true)}
              className="w-full aspect-video object-cover rounded-xl border border-[#222b42]"
            />
          )}
        </div>
      </div>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white">
              Paquets d’installation multiplateformes
            </h2>
            <p className="text-xs text-slate-400">
              Chaque archive ZIP inclut le moteur autonome, le script de lancement OS et
              le manuel français.
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-400 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            <span>Empreintes SHA-256 calculées en direct</span>
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-64 rounded-2xl bg-[#131b2e] border border-[#192237] p-6 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(catalog?.packages ?? []).map((pkg) => (
              <article
                key={pkg.platform}
                className="bg-[#131b2e] border border-[#192237] rounded-2xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-base font-bold text-white">
                      <Laptop className="w-4 h-4 text-blue-400" />
                      <span>{PLATFORM_LABELS[pkg.platform]}</span>
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      {formatBytesFr(pkg.sizeBytes)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300">{pkg.osLabel}</p>

                  <div className="text-xs text-slate-400 space-y-1 bg-[#0b1326] border border-[#192237] rounded-xl p-3">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Lanceur</span>
                      <span className="font-mono text-slate-200 truncate">
                        {pkg.launcherName}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Prérequis</span>
                      <span className="text-slate-300">{pkg.requirements}</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>SHA-256 de l’archive</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            pkg.platform,
                            pkg.sha256,
                            `SHA-256 (${PLATFORM_LABELS[pkg.platform]})`
                          )
                        }
                        className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300"
                      >
                        {copiedId === pkg.platform ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Copié</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copier</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="font-mono text-[11px] text-slate-300 bg-[#060e20] border border-[#192237] rounded-lg px-2.5 py-1.5 truncate">
                      {pkg.sha256}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDownloadPackage(pkg)}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Télécharger (.zip)</span>
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="bg-[#131b2e] border border-[#192237] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Terminal className="w-5 h-5 text-blue-400" />
            <h3 className="text-base font-bold text-white">
              Utilisation rapide en ligne de commande ou interface locale
            </h3>
          </div>
          <button
            type="button"
            onClick={() =>
              handleCopy(
                'cli',
                'node omnidownloader.mjs --ui',
                'Commande de lancement'
              )
            }
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300"
          >
            {copiedId === 'cli' ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Commande copiée</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copier la commande</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 font-mono text-xs">
          <div className="bg-[#060e20] border border-[#192237] rounded-xl p-4 space-y-1.5">
            <div className="text-slate-400">1. Lancer l’interface locale (port 4100)</div>
            <div className="text-emerald-400">node omnidownloader.mjs --ui</div>
          </div>
          <div className="bg-[#060e20] border border-[#192237] rounded-xl p-4 space-y-1.5">
            <div className="text-slate-400">2. Télécharger directement depuis le terminal</div>
            <div className="text-blue-300">
              node omnidownloader.mjs --rate 25 https://exemple.com/archive.zip
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
