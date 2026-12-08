import React, { useState } from 'react';
import { Download, MonitorDown, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  alwaysVisible?: boolean;
  label?: string;
  onOpenSoftware?: () => void;
}

export function PWAInstallButton({
  className = '',
  alwaysVisible = false,
  label = 'Installer l’App',
  onOpenSoftware,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [guideMode, setGuideMode] = useState<'none' | 'ios' | 'browser'>('none');

  if (isInstalled) return null;
  if (!alwaysVisible && !isInstallable && !isIOS) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await promptInstall();
      if (outcome !== 'unavailable') return;
    }
    if (isIOS) {
      setGuideMode('ios');
    } else {
      setGuideMode('browser');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          className ||
          'inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#131b2e] border border-[#222b42] hover:border-blue-500/50 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500'
        }
      >
        <Smartphone className="w-4 h-4 text-blue-400 shrink-0" />
        <span>{label}</span>
      </button>

      {guideMode !== 'none' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md bg-[#131b2e] border border-[#222b42] rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="pwa-guide-title" className="text-lg font-bold text-white">
                  {guideMode === 'ios'
                    ? 'Installer sur iPhone / iPad'
                    : 'Installer l’application Web (PWA)'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Exécutez OmniDownloader comme une application dédiée hors-ligne.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideMode('none')}
                aria-label="Fermer"
                className="w-9 h-9 rounded-lg bg-[#0b1326] border border-[#192237] text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {guideMode === 'ios' ? (
              <ol className="space-y-3 text-sm text-slate-300">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-blue-400 mt-0.5">
                    01.
                  </span>
                  <span>
                    Appuyez sur le bouton <Share className="w-4 h-4 inline text-blue-400 mx-1" />
                    <strong>Partager</strong> dans la barre Safari.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-blue-400 mt-0.5">
                    02.
                  </span>
                  <span>
                    Sélectionnez <strong>Sur l’écran d’accueil</strong> puis validez{' '}
                    <strong>Ajouter</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-slate-300">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-blue-400 mt-0.5">
                    01.
                  </span>
                  <span>
                    Dans Chrome, Edge ou Brave, cliquez sur l’icône{' '}
                    <Download className="w-4 h-4 inline text-blue-400 mx-1" />
                    <strong>Installer</strong> à droite de la barre d’adresse.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-blue-400 mt-0.5">
                    02.
                  </span>
                  <span>
                    Si vous consultez l’application dans un aperçu intégré, ouvrez-la
                    dans son onglet navigateur ou utilisez le{' '}
                    <strong>Logiciel Bureau v2.4</strong> ci-dessous.
                  </span>
                </li>
              </ol>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
              {onOpenSoftware && (
                <button
                  type="button"
                  onClick={() => {
                    setGuideMode('none');
                    onOpenSoftware();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0b1326] border border-[#222b42] hover:border-blue-500/40 text-xs font-semibold text-slate-200"
                >
                  <MonitorDown className="w-4 h-4 text-blue-400" />
                  <span>Logiciel Bureau</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setGuideMode('none')}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
              >
                Compris
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
