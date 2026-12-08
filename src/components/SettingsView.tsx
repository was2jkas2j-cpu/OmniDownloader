import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { EngineSettings } from '../types/downloader';

interface SettingsViewProps {
  settings: EngineSettings;
  onSaveSettings: (patch: Partial<EngineSettings>) => Promise<void>;
}

export function SettingsView({ settings, onSaveSettings }: SettingsViewProps) {
  const [rateLimit, setRateLimit] = useState(settings.rateLimitMBps);
  const [maxConcurrent, setMaxConcurrent] = useState(settings.maxConcurrent);
  const [diskQuotaGb, setDiskQuotaGb] = useState(settings.diskQuotaGb);
  const [autoVerify, setAutoVerify] = useState(settings.autoVerifySha256);
  const [autoRetryErrors, setAutoRetryErrors] = useState(settings.autoRetryErrors);
  const [autoSaveToBrowser, setAutoSaveToBrowser] = useState(settings.autoSaveToBrowser);
  const [maxRetries, setMaxRetries] = useState(settings.maxRetries);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRateLimit(settings.rateLimitMBps);
    setMaxConcurrent(settings.maxConcurrent);
    setDiskQuotaGb(settings.diskQuotaGb);
    setAutoVerify(settings.autoVerifySha256);
    setAutoRetryErrors(settings.autoRetryErrors);
    setAutoSaveToBrowser(settings.autoSaveToBrowser);
    setMaxRetries(settings.maxRetries);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        rateLimitMBps: rateLimit,
        maxConcurrent,
        diskQuotaGb,
        autoVerifySha256: autoVerify,
        autoRetryErrors,
        autoSaveToBrowser,
        maxRetries,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Paramètres du moteur</h1>
        <p className="text-xs text-slate-400 mt-1">
          Configurez le limiteur de bande passante, les reprises automatiques, l’export navigateur et la vérification d’intégrité.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-[#131b2e] border border-[#192237] rounded-2xl p-6 space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label
              htmlFor="rate-limit-select"
              className="block text-sm font-semibold text-white"
            >
              Limiteur de débit global
            </label>
            <select
              id="rate-limit-select"
              value={rateLimit}
              onChange={(e) => setRateLimit(Number(e.target.value))}
              className="w-full min-h-[44px] bg-[#0b1326] border border-[#222b42] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
            >
              <option value={0}>Illimité (bande passante maximale)</option>
              <option value={25}>25 Mo/s</option>
              <option value={10}>10 Mo/s</option>
              <option value={5}>5 Mo/s</option>
              <option value={2}>2 Mo/s (économie réseau)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="max-retries"
              className="block text-sm font-semibold text-white"
            >
              Tentatives de reprise auto
            </label>
            <select
              id="max-retries"
              value={maxRetries}
              onChange={(e) => setMaxRetries(Number(e.target.value))}
              className="w-full min-h-[44px] bg-[#0b1326] border border-[#222b42] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
            >
              {[0, 1, 2, 3, 5].map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? 'Aucune tentative auto' : `${n} tentative${n > 1 ? 's' : ''} max`}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label
              htmlFor="max-concurrent"
              className="block text-sm font-semibold text-white"
            >
              Transferts simultanés max
            </label>
            <select
              id="max-concurrent"
              value={maxConcurrent}
              onChange={(e) => setMaxConcurrent(Number(e.target.value))}
              className="w-full min-h-[44px] bg-[#0b1326] border border-[#222b42] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
            >
              {[1, 2, 3, 4, 6, 8].map((n) => (
                <option key={n} value={n}>
                  {n} flux simultané{n > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="disk-quota"
              className="block text-sm font-semibold text-white"
            >
              Quota d’affichage disque (Go)
            </label>
            <input
              id="disk-quota"
              type="number"
              min={10}
              max={10000}
              value={diskQuotaGb}
              onChange={(e) => setDiskQuotaGb(Number(e.target.value))}
              className="w-full min-h-[44px] bg-[#0b1326] border border-[#222b42] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-semibold text-white">
            Dossier cible confiné sur le serveur
          </div>
          <div className="px-4 py-3 rounded-xl bg-[#0b1326] border border-[#192237] text-xs font-mono text-slate-300 truncate">
            {settings.targetFolderDisplay}
          </div>
        </div>

        <div className="space-y-3">
          <label className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#0b1326] border border-[#192237] cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-white">
                Reprise automatique en cas de coupure réseau
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Relance automatiquement le flux avec en-tête Range et adaptation des en-têtes HTTP.
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoRetryErrors}
              onChange={(e) => setAutoRetryErrors(e.target.checked)}
              className="w-5 h-5 accent-blue-600 rounded"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#0b1326] border border-[#192237] cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-white">
                Enregistrement automatique vers le navigateur
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Déclenche automatiquement le téléchargement du fichier sur votre ordinateur dès qu’il est prêt.
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoSaveToBrowser}
              onChange={(e) => setAutoSaveToBrowser(e.target.checked)}
              className="w-5 h-5 accent-blue-600 rounded"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#0b1326] border border-[#192237] cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-white">
                Vérification SHA-256 automatique
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Calcule et vérifie l’empreinte cryptographique dès la fin de chaque transfert.
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoVerify}
              onChange={(e) => setAutoVerify(e.target.checked)}
              className="w-5 h-5 accent-blue-600 rounded"
            />
          </label>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Enregistrement…' : 'Enregistrer les paramètres'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
