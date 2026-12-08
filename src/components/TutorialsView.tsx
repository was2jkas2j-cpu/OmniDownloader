import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FolderOpen,
  Gauge,
  GitBranch,
  Layers,
  Loader2,
  PauseCircle,
  Play,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { NavView } from '../types/downloader';

interface TutorialsViewProps {
  onStartUrlInput: (rawInput: string) => Promise<void>;
  onStartPresetDownload: (presetId: string) => Promise<void>;
  onCycleRateLimit: () => Promise<void>;
  onOpenTargetFolder: () => void;
  onSelectView: (view: NavView) => void;
  onNotify: (message: string, type?: 'success' | 'info' | 'error') => void;
}

interface VerificationStep {
  id: string;
  label: string;
  status: 'idle' | 'running' | 'passed' | 'failed';
  detail: string;
}

const INITIAL_CHECKS: VerificationStep[] = [
  {
    id: 'health',
    label: '1. Santé & latence du moteur Express (125 000 To/s max)',
    status: 'idle',
    detail: 'Vérifie la disponibilité de /api/health et le répertoire cible.',
  },
  {
    id: 'ssrf',
    label: '2. Protection anti-SSRF sur les accès locaux/privés',
    status: 'idle',
    detail: 'Confirme le blocage automatique des adresses locales non autorisées.',
  },
  {
    id: 'http_real',
    label: '3. Normalisation automatique & téléchargement HTTP réel',
    status: 'idle',
    detail: 'Soumet une URL sans https:// et vérifie l’écriture disque + SHA-256.',
  },
  {
    id: 'preset_stream',
    label: '4. Flux direct catalogue, limiteur de débit & fichier disque',
    status: 'idle',
    detail: 'Lance une ressource catalogue, vérifie /api/files et /api/downloads/:id/verify.',
  },
];

export function TutorialsView({
  onStartUrlInput,
  onStartPresetDownload,
  onCycleRateLimit,
  onOpenTargetFolder,
  onSelectView,
  onNotify,
}: TutorialsViewProps) {
  const [checks, setChecks] = useState<VerificationStep[]>(INITIAL_CHECKS);
  const [runningSuite, setRunningSuite] = useState(false);
  const [completedTutorials, setCompletedTutorials] = useState<Record<string, boolean>>({});

  const markTutorialDone = (id: string) => {
    setCompletedTutorials((prev) => ({ ...prev, [id]: true }));
  };

  const updateCheck = (
    id: string,
    patch: Partial<VerificationStep>
  ) => {
    setChecks((prev) =>
      prev.map((step) => (step.id === id ? { ...step, ...patch } : step))
    );
  };

  const runFullVerification = async () => {
    setRunningSuite(true);
    setChecks(INITIAL_CHECKS);
    const createdTaskIds: string[] = [];

    try {
      // Step 1: Health check
      updateCheck('health', { status: 'running', detail: 'Test de /api/health en cours…' });
      const t0 = performance.now();
      const healthRes = await fetch('/api/health');
      const healthData = (await healthRes.json()) as { ok?: boolean; downloadsDir?: string };
      const pingMs = Math.max(1, Math.round(performance.now() - t0));
      if (!healthRes.ok || !healthData.ok) {
        throw new Error('Le serveur Express ne répond pas correctement.');
      }
      updateCheck('health', {
        status: 'passed',
        detail: `Serveur actif (${pingMs} ms) · Répertoire : ${healthData.downloadsDir}`,
      });

      // Step 2: SSRF guard check
      updateCheck('ssrf', { status: 'running', detail: 'Vérification du filtre anti-SSRF…' });
      const ssrfRes = await fetch('/api/downloads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'http://127.0.0.1:3000/api/health' }),
      });
      if (ssrfRes.status !== 400) {
        updateCheck('ssrf', {
          status: 'failed',
          detail: `Réponse inattendue : HTTP ${ssrfRes.status}`,
        });
      } else {
        const ssrfErr = (await ssrfRes.json()) as { error?: string };
        updateCheck('ssrf', {
          status: 'passed',
          detail: `Bloqué comme attendu : ${ssrfErr.error}`,
        });
      }

      // Step 3: Auto-normalized HTTP download (no https:// prefix)
      updateCheck('http_real', {
        status: 'running',
        detail: 'Téléchargement réel de www.rfc-editor.org/rfc/rfc9110.txt…',
      });
      const dlRes = await fetch('/api/downloads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'www.rfc-editor.org/rfc/rfc9110.txt' }),
      });
      const dlData = (await dlRes.json()) as {
        task?: { id: string; filename: string };
        error?: string;
      };
      if (!dlRes.ok || !dlData.task) {
        updateCheck('http_real', {
          status: 'failed',
          detail: dlData.error ?? 'Échec de création de la tâche HTTP.',
        });
      } else {
        createdTaskIds.push(dlData.task.id);
        let finishedTask: { status: string; downloadedBytes: number; sha256: string } | null = null;
        for (let i = 0; i < 15; i++) {
          await new Promise((r) => setTimeout(r, 400));
          const stateRes = await fetch('/api/state');
          if (stateRes.ok) {
            const snap = (await stateRes.json()) as {
              tasks: Array<{ id: string; status: string; downloadedBytes: number; sha256: string }>;
            };
            const found = snap.tasks.find((t) => t.id === dlData.task?.id);
            if (found && (found.status === 'completed' || found.status === 'error')) {
              finishedTask = found;
              break;
            }
          }
        }

        if (finishedTask && finishedTask.status === 'completed') {
          updateCheck('http_real', {
            status: 'passed',
            detail: `${dlData.task.filename} (${finishedTask.downloadedBytes} o) · SHA-256 : ${finishedTask.sha256.slice(0, 16)}…`,
          });
        } else {
          updateCheck('http_real', {
            status: 'failed',
            detail: 'Le téléchargement distant ne s’est pas terminé dans le délai imparti.',
          });
        }
      }

      // Step 4: Preset stream + disk listing + SHA-256 verification
      updateCheck('preset_stream', {
        status: 'running',
        detail: 'Lancement de Design_System_Specs_2025.pdf + vérification SHA-256…',
      });
      const presetRes = await fetch('/api/downloads/preset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ presetId: 'design_specs' }),
      });
      const presetData = (await presetRes.json()) as {
        task?: { id: string; filename: string };
      };
      if (!presetRes.ok || !presetData.task) {
        updateCheck('preset_stream', {
          status: 'failed',
          detail: 'Impossible de lancer le flux catalogue.',
        });
      } else {
        createdTaskIds.push(presetData.task.id);
        let ready = false;
        for (let i = 0; i < 15; i++) {
          await new Promise((r) => setTimeout(r, 350));
          const verifyRes = await fetch(
            `/api/downloads/${encodeURIComponent(presetData.task.id)}/verify`,
            { method: 'POST' }
          );
          if (verifyRes.ok) {
            const verified = (await verifyRes.json()) as {
              task: { sha256: string; downloadedBytes: number };
            };
            const filesRes = await fetch('/api/files');
            const filesData = (await filesRes.json()) as {
              files: Array<{ name: string }>;
            };
            const present = filesData.files.some((f) => f.name === presetData.task?.filename);
            if (present) {
              updateCheck('preset_stream', {
                status: 'passed',
                detail: `${presetData.task.filename} vérifié sur disque (${verified.task.downloadedBytes} o) · SHA-256 : ${verified.task.sha256.slice(0, 16)}…`,
              });
              ready = true;
              break;
            }
          }
        }
        if (!ready) {
          updateCheck('preset_stream', {
            status: 'failed',
            detail: 'Délai dépassé lors de la vérification du fichier sur disque.',
          });
        }
      }

      onNotify('Vérification complète des manipulations terminée.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Erreur lors de la vérification.',
        'error'
      );
    } finally {
      // Clean up temporary verification tasks so the user's queue stays neat
      for (const taskId of createdTaskIds) {
        await fetch(`/api/downloads/${encodeURIComponent(taskId)}`, {
          method: 'DELETE',
        }).catch(() => undefined);
      }
      setRunningSuite(false);
    }
  };

  const tutorials = [
    {
      id: 'url_direct',
      title: '01. Téléchargement instantané par URL (avec ou sans https://)',
      icon: ClipboardPaste,
      steps: [
        'Allez sur le Dashboard et repérez la barre de saisie en haut.',
        'Collez n’importe quelle URL HTTP/HTTPS — même sans préfixe https:// (ex. www.rfc-editor.org/rfc/rfc9110.txt).',
        'Cliquez sur Coller pour récupérer le presse-papiers automatiquement, puis sur Télécharger.',
      ],
      actionLabel: 'Tester cet exemple maintenant',
      onAction: async () => {
        await onStartUrlInput('www.rfc-editor.org/rfc/rfc9110.txt');
        markTutorialDone('url_direct');
        onSelectView('dashboard');
      },
    },
    {
      id: 'batch_drop',
      title: '02. Importation en lot, Glisser-Déposer et Raccourci Ctrl+V',
      icon: Layers,
      steps: [
        'Pour lancer plusieurs fichiers d’un coup, séparez vos liens par un espace ou un retour à la ligne.',
        'Vous pouvez aussi glisser-déposer un lien ou un fichier .txt contenant des URL sur la boîte d’accueil.',
        'Hors champ texte, appuyez simplement sur Ctrl+V (ou Cmd+V) n’importe où dans l’application.',
      ],
      actionLabel: 'Tester un lot de 2 liens',
      onAction: async () => {
        await onStartUrlInput(
          'https://www.rfc-editor.org/rfc/rfc9110.txt https://raw.githubusercontent.com/github/gitignore/main/Node.gitignore'
        );
        markTutorialDone('batch_drop');
        onSelectView('dashboard');
      },
    },
    {
      id: 'smart_resolve',
      title: '03. Résolution intelligente (GitHub, Dropbox, Google Drive, HuggingFace)',
      icon: GitBranch,
      steps: [
        'GitHub : collez un dépôt (github.com/utilisateur/depot) ou un lien /blob/ ; le moteur résout automatiquement le fichier brut ou la dernière release.',
        'Dropbox : les liens ?dl=0 sont automatiquement convertis en ?dl=1 pour télécharger le vrai fichier.',
        'Google Drive & HuggingFace : les pages d’aperçu sont réécrites en liens directs binaires.',
      ],
      actionLabel: 'Tester un lien GitHub brut',
      onAction: async () => {
        await onStartUrlInput('https://github.com/github/gitignore/blob/main/Node.gitignore');
        markTutorialDone('smart_resolve');
        onSelectView('dashboard');
      },
    },
    {
      id: 'pause_resume',
      title: '04. Pause, Reprise HTTP Range et Relance des erreurs',
      icon: PauseCircle,
      steps: [
        'Cliquez sur le bouton Pause d’une carte pour interrompre le flux tout en conservant le fichier partiel (.part) sur le disque.',
        'Cliquez sur Lecture pour reprendre au dernier octet téléchargé via l’en-tête HTTP Range.',
        'Utilisez Tout suspendre, Reprendre ou Tout relancer (dans Téléchargements) pour piloter toute la file.',
      ],
      actionLabel: 'Ouvrir le gestionnaire des tâches',
      onAction: () => {
        markTutorialDone('pause_resume');
        onSelectView('downloads');
      },
    },
    {
      id: 'rate_limiter',
      title: '05. Limiteur de débit, Concurrence et Reprise automatique',
      icon: Gauge,
      steps: [
        'Dans le panneau État Réseau & Disque à droite, cliquez sur Limiteur de débit pour basculer entre Illimité, 25 Mo/s, 10 Mo/s et 2 Mo/s.',
        'Dans Paramètres, ajustez le nombre de flux simultanés (1 à 8) et le nombre maximal de tentatives de reprise auto.',
        'Si un serveur distant renvoie 403/406, le moteur adapte automatiquement ses en-têtes pour réussir le transfert.',
      ],
      actionLabel: 'Basculer le limiteur maintenant',
      onAction: async () => {
        await onCycleRateLimit();
        markTutorialDone('rate_limiter');
      },
    },
    {
      id: 'folder_sha256',
      title: '06. Dossier cible, Export navigateur et Empreinte SHA-256',
      icon: FolderOpen,
      steps: [
        'Cliquez sur Ouvrir le dossier cible pour lister tous les fichiers enregistrés sur le serveur Express.',
        'Cliquez sur Enregistrer sur n’importe quelle carte terminée (ou activez l’enregistrement auto dans Paramètres).',
        'Dépliez la flèche Détails d’une carte pour consulter l’URL résolue, le type MIME, le statut HTTP et revérifier le SHA-256.',
      ],
      actionLabel: 'Ouvrir le dossier cible',
      onAction: () => {
        markTutorialDone('folder_sha256');
        onOpenTargetFolder();
      },
    },
    {
      id: 'catalog_direct',
      title: '07. Catalogue Multimédia & Téléchargement direct en 1 clic',
      icon: Download,
      steps: [
        'En bas du Dashboard, utilisez les onglets Tout, Vidéos 4K, Audio FLAC, Images ISO et Documents.',
        'Cliquez sur Télécharger direct sur la carte souhaitée pour générer et streamer immédiatement le fichier côté serveur.',
      ],
      actionLabel: 'Lancer Design_System_Specs_2025.pdf',
      onAction: async () => {
        await onStartPresetDownload('design_specs');
        markTutorialDone('catalog_direct');
        onSelectView('dashboard');
      },
    },
    {
      id: 'search_alerts',
      title: '08. Recherche unifiée et Centre d’alertes',
      icon: Search,
      steps: [
        'Saisissez un mot-clé dans la barre de recherche en haut et validez pour filtrer tâches et ressources dans Recherche.',
        'Cliquez sur la cloche en haut à droite ou ouvrez Alertes pour suivre les événements temps réel et acquitter les notifications.',
      ],
      actionLabel: 'Consulter la recherche unifiée',
      onAction: () => {
        markTutorialDone('search_alerts');
        onSelectView('search');
      },
    },
  ];

  const completedCount = Object.values(completedTutorials).filter(Boolean).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-blue-400 text-xs font-semibold mb-1">
            <BookOpen className="w-4 h-4" />
            <span>Centre de prise en main & validation</span>
          </div>
          <h1 className="text-xl font-bold text-white">
            Tutoriels complets sur chaque manipulation
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Suivez chaque guide étape par étape et exécutez la vérification automatisée du moteur Express (capacité affichée : 125 000 To/s max).
          </p>
        </div>

        <div className="text-xs font-mono tabular-nums text-slate-300 bg-[#131b2e] border border-[#192237] rounded-xl px-4 py-2.5 shrink-0">
          Manipulations testées : {completedCount} / {tutorials.length}
        </div>
      </div>

      {/* Automated End-to-End Verification Panel */}
      <section className="bg-[#131b2e] border border-[#222b42] rounded-2xl p-6 space-y-5 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span>Vérification automatique de bout en bout</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Exécute des tests réels sur le serveur Express (santé, sécurité anti-SSRF, téléchargement HTTP sans préfixe, flux catalogue et contrôle SHA-256).
            </p>
          </div>

          <button
            type="button"
            disabled={runningSuite}
            onClick={runFullVerification}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            {runningSuite ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span>
              {runningSuite ? 'Vérification en cours…' : 'Lancer la vérification complète'}
            </span>
          </button>
        </div>

        <div className="divide-y divide-[#192237] border border-[#192237] rounded-xl bg-[#0b1326]/60 overflow-hidden">
          {checks.map((step) => (
            <div
              key={step.id}
              className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="flex items-start gap-3 min-w-0">
                {step.status === 'passed' && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                )}
                {step.status === 'failed' && (
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                )}
                {step.status === 'running' && (
                  <Loader2 className="w-4 h-4 text-blue-400 animate-spin shrink-0 mt-0.5" />
                )}
                {step.status === 'idle' && (
                  <span className="w-4 h-4 rounded-full border border-slate-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white">
                    {step.label}
                  </div>
                  <div className="text-xs text-slate-400 font-mono mt-0.5 break-all">
                    {step.detail}
                  </div>
                </div>
              </div>

              <span
                className={`text-xs font-mono shrink-0 ${
                  step.status === 'passed'
                    ? 'text-emerald-400'
                    : step.status === 'failed'
                      ? 'text-red-400'
                      : step.status === 'running'
                        ? 'text-blue-400'
                        : 'text-slate-500'
                }`}
              >
                {step.status === 'passed'
                  ? 'Validé'
                  : step.status === 'failed'
                    ? 'Échec'
                    : step.status === 'running'
                      ? 'En cours'
                      : 'En attente'}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Step-by-Step Interactive Tutorials Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {tutorials.map((tut) => {
          const Icon = tut.icon;
          const isDone = Boolean(completedTutorials[tut.id]);
          return (
            <article
              key={tut.id}
              className="bg-[#131b2e] border border-[#192237] hover:border-blue-500/40 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#0b1326] border border-[#222b42] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-blue-400" />
                    </div>
                    <h3 className="text-sm font-bold text-white leading-snug">
                      {tut.title}
                    </h3>
                  </div>

                  {isDone && (
                    <span className="text-xs font-medium text-emerald-400 inline-flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Testé</span>
                    </span>
                  )}
                </div>

                <ol className="space-y-2 text-xs text-slate-300 leading-relaxed pl-4 list-decimal">
                  {tut.steps.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ol>
              </div>

              <div className="pt-2 border-t border-[#192237] flex justify-end">
                <button
                  type="button"
                  onClick={() => void tut.onAction()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#192237] hover:bg-blue-600 text-slate-200 hover:text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{tut.actionLabel}</span>
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
