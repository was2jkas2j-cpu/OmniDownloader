import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertsView } from './components/AlertsView';
import { DownloadCard } from './components/DownloadCard';
import { DownloadsView } from './components/DownloadsView';
import { HeroDownloadBox } from './components/HeroDownloadBox';
import { MediaTrendsSection } from './components/MediaTrendsSection';
import { NetworkTelemetryPanel } from './components/NetworkTelemetryPanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SearchView } from './components/SearchView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { SoftwareView } from './components/SoftwareView';
import { TargetFolderModal } from './components/TargetFolderModal';
import { ToastContainer } from './components/ToastContainer';
import { TopBar } from './components/TopBar';
import { TutorialsView } from './components/TutorialsView';
import { WebsiteView } from './components/WebsiteView';
import {
  AlertItem,
  DiskUsageInfo,
  DownloadTask,
  EngineSettings,
  EngineSnapshot,
  NavView,
  ToastMessage,
  WorkspaceMode,
} from './types/downloader';

const DEFAULT_SETTINGS: EngineSettings = {
  rateLimitMBps: 0,
  maxConcurrent: 3,
  diskQuotaGb: 4000,
  autoVerifySha256: true,
  autoRetryErrors: true,
  autoSaveToBrowser: false,
  maxRetries: 3,
  targetFolderDisplay: './downloads',
};

const DEFAULT_DISK: DiskUsageInfo = {
  usedBytes: 0,
  fileCount: 0,
  quotaBytes: 4000 * 1024 * 1024 * 1024,
  folderPath: './downloads',
};

export default function App() {
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(() => {
    if (typeof window !== 'undefined') {
      const standalone = window.matchMedia('(display-mode: standalone)').matches;
      if (standalone) return 'app';
      const saved = window.sessionStorage.getItem('omni_workspace');
      if (saved === 'app' || saved === 'site') return saved;
    }
    return 'site';
  });
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const [settings, setSettings] = useState<EngineSettings>(DEFAULT_SETTINGS);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [diskUsage, setDiskUsage] = useState<DiskUsageInfo>(DEFAULT_DISK);
  const [latencyMs, setLatencyMs] = useState<number>(12);
  const [targetFolderOpen, setTargetFolderOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const knownCompletedIdsRef = useRef<Set<string> | null>(null);

  const notify = useCallback(
    (message: string, type: ToastMessage['type'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const triggerBrowserSave = useCallback((task: DownloadTask) => {
    const link = document.createElement('a');
    link.href = `/api/downloads/${encodeURIComponent(task.id)}/file`;
    link.download = task.filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, []);

  const applySnapshot = useCallback(
    (snap: EngineSnapshot) => {
      if (knownCompletedIdsRef.current === null) {
        knownCompletedIdsRef.current = new Set(
          snap.tasks.filter((t) => t.status === 'completed').map((t) => t.id)
        );
      } else if (snap.settings.autoSaveToBrowser) {
        for (const task of snap.tasks) {
          if (
            task.status === 'completed' &&
            !knownCompletedIdsRef.current.has(task.id)
          ) {
            knownCompletedIdsRef.current.add(task.id);
            triggerBrowserSave(task);
            notify(`Enregistrement navigateur lancé : ${task.filename}`, 'success');
          }
        }
      } else {
        for (const task of snap.tasks) {
          if (task.status === 'completed') {
            knownCompletedIdsRef.current.add(task.id);
          }
        }
      }

      setTasks(snap.tasks);
      setSettings(snap.settings);
      setAlerts(snap.alerts);
      setDiskUsage(snap.diskUsage);
    },
    [notify, triggerBrowserSave]
  );

  // Load initial state + subscribe to real-time SSE stream
  useEffect(() => {
    let active = true;

    fetch('/api/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: EngineSnapshot | null) => {
        if (active && data) {
          applySnapshot(data);
        }
      })
      .catch(() => undefined);

    const eventSource = new EventSource('/api/events');
    eventSource.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as EngineSnapshot;
        if (active) {
          applySnapshot(parsed);
        }
      } catch {
        // Ignore malformed SSE event
      }
    };

    return () => {
      active = false;
      eventSource.close();
    };
  }, [applySnapshot]);

  // Measure real Express server round-trip latency
  useEffect(() => {
    let mounted = true;
    const measurePing = async () => {
      const t0 = performance.now();
      try {
        const res = await fetch('/api/health');
        if (res.ok && mounted) {
          setLatencyMs(Math.max(1, Math.round(performance.now() - t0)));
        }
      } catch {
        // Ignore transient network check errors
      }
    };

    void measurePing();
    const timer = window.setInterval(measurePing, 8000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  const handleStartUrlInput = useCallback(
    async (rawInput: string) => {
      const tokens = rawInput
        .split(/[\s\r\n]+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 3);

      if (tokens.length > 1) {
        try {
          const res = await fetch('/api/downloads/batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ urls: tokens }),
          });
          const data = (await res.json()) as {
            error?: string;
            created?: DownloadTask[];
            rejected?: Array<{ input: string; reason: string }>;
          };
          if (!res.ok) {
            notify(data.error ?? 'Impossible de lancer le lot de liens.', 'error');
            return;
          }
          const okCount = data.created?.length ?? 0;
          const koCount = data.rejected?.length ?? 0;
          notify(
            koCount > 0
              ? `${okCount} téléchargement(s) lancé(s), ${koCount} ignoré(s).`
              : `${okCount} téléchargement(s) lancé(s) en parallèle.`,
            'success'
          );
        } catch {
          notify('Erreur de communication avec le serveur Express.', 'error');
        }
        return;
      }

      try {
        const res = await fetch('/api/downloads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: rawInput }),
        });
        const data = (await res.json()) as { error?: string; task?: DownloadTask };
        if (!res.ok) {
          notify(data.error ?? 'Impossible de lancer le téléchargement.', 'error');
          return;
        }
        notify(`Téléchargement lancé : ${data.task?.filename ?? 'fichier'}`, 'success');
      } catch {
        notify('Erreur de communication avec le serveur Express.', 'error');
      }
    },
    [notify]
  );

  // Global paste listener (Ctrl+V / Cmd+V anywhere outside form inputs)
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const pastedText = e.clipboardData?.getData('text/plain')?.trim();
      if (pastedText && (pastedText.includes('http') || pastedText.includes('.'))) {
        e.preventDefault();
        void handleStartUrlInput(pastedText);
      }
    };
    window.addEventListener('paste', handleGlobalPaste);
    return () => window.removeEventListener('paste', handleGlobalPaste);
  }, [handleStartUrlInput]);

  const activeTasks = useMemo(
    () => tasks.filter((t) => t.status === 'active'),
    [tasks]
  );

  const dashboardTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const visible = q
      ? tasks.filter(
          (t) =>
            t.filename.toLowerCase().includes(q) ||
            t.sourceLabel.toLowerCase().includes(q)
        )
      : tasks;
    return visible.slice(0, 6);
  }, [tasks, searchQuery]);

  const aggregateSpeedBytes = useMemo(
    () => activeTasks.reduce((sum, t) => sum + t.speedBytesPerSec, 0),
    [activeTasks]
  );

  const unreadAlertsCount = useMemo(
    () => alerts.filter((a) => !a.read).length,
    [alerts]
  );

  const handleStartPresetDownload = async (presetId: string) => {
    try {
      const res = await fetch('/api/downloads/preset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ presetId }),
      });
      const data = (await res.json()) as { error?: string; task?: DownloadTask };
      if (!res.ok) {
        notify(data.error ?? 'Ressource indisponible.', 'error');
        return;
      }
      notify(
        `Téléchargement direct lancé : ${data.task?.filename ?? 'ressource'}`,
        'success'
      );
    } catch {
      notify('Erreur de communication avec le serveur Express.', 'error');
    }
  };

  const handlePauseTask = async (id: string) => {
    await fetch(`/api/downloads/${encodeURIComponent(id)}/pause`, {
      method: 'POST',
    });
    notify('Téléchargement mis en pause.', 'info');
  };

  const handleResumeTask = async (id: string) => {
    await fetch(`/api/downloads/${encodeURIComponent(id)}/resume`, {
      method: 'POST',
    });
    notify('Téléchargement repris.', 'info');
  };

  const handleDeleteTask = async (id: string) => {
    await fetch(`/api/downloads/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    notify('Téléchargement annulé et supprimé.', 'info');
  };

  const handleVerifyTask = async (id: string) => {
    const res = await fetch(`/api/downloads/${encodeURIComponent(id)}/verify`, {
      method: 'POST',
    });
    if (res.ok) {
      notify('Empreinte SHA-256 vérifiée sur le disque.', 'success');
    } else {
      notify('Impossible de vérifier le fichier.', 'error');
    }
  };

  const handlePauseAll = async () => {
    await fetch('/api/downloads/pause-all', { method: 'POST' });
    notify('Tous les téléchargements en cours ont été suspendus.', 'info');
  };

  const handleResumeAll = async () => {
    await fetch('/api/downloads/resume-all', { method: 'POST' });
    notify('Reprise de tous les téléchargements en attente.', 'success');
  };

  const handleRetryFailed = async () => {
    await fetch('/api/downloads/retry-failed', { method: 'POST' });
    notify('Relance de tous les téléchargements interrompus.', 'info');
  };

  const handleClearCompleted = async () => {
    await fetch('/api/downloads/clear-completed', { method: 'POST' });
    notify('Historique des téléchargements terminés nettoyé.', 'info');
  };

  const handleCycleRateLimit = async () => {
    const steps = [0, 25, 10, 2];
    const currentIdx = steps.indexOf(settings.rateLimitMBps);
    const nextLimit = steps[(currentIdx + 1) % steps.length];
    await handleSaveSettings({ rateLimitMBps: nextLimit });
  };

  const handleSaveSettings = async (patch: Partial<EngineSettings>) => {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      if (patch.rateLimitMBps !== undefined && Object.keys(patch).length === 1) {
        notify(
          patch.rateLimitMBps === 0
            ? 'Limiteur de débit désactivé (mode illimité).'
            : `Limiteur de débit activé (${patch.rateLimitMBps} Mo/s max).`,
          'success'
        );
      } else {
        notify('Paramètres enregistrés avec succès.', 'success');
      }
    } else {
      notify('Impossible d’enregistrer les paramètres.', 'error');
    }
  };

  const handleMarkAlertsRead = async () => {
    await fetch('/api/alerts/mark-read', { method: 'POST' });
  };

  const handleClearAlerts = async () => {
    await fetch('/api/alerts', { method: 'DELETE' });
    notify('Journal d’alertes vidé.', 'info');
  };

  const switchWorkspace = useCallback((mode: WorkspaceMode, targetView?: NavView) => {
    setWorkspaceMode(mode);
    if (targetView) {
      setActiveView(targetView);
    }
    try {
      window.sessionStorage.setItem('omni_workspace', mode);
    } catch {
      // Ignore storage errors
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartUrlAndOpenApp = useCallback(
    async (rawUrl: string) => {
      switchWorkspace('app', 'dashboard');
      await handleStartUrlInput(rawUrl);
    },
    [handleStartUrlInput, switchWorkspace]
  );

  return (
    <>
      {workspaceMode === 'site' ? (
        <WebsiteView
          activeDownloadsCount={activeTasks.length}
          onEnterApp={(view) => switchWorkspace('app', view ?? 'dashboard')}
          onStartUrlAndOpenApp={handleStartUrlAndOpenApp}
          onNotify={notify}
        />
      ) : (
        <div className="min-h-screen bg-[#0b1326] text-slate-100 flex">
          <Sidebar
            activeView={activeView}
            onSelectView={setActiveView}
            onOpenWebsite={() => switchWorkspace('site')}
            activeDownloadsCount={activeTasks.length}
            unreadAlertsCount={unreadAlertsCount}
          />

          <div className="flex-1 min-w-0 flex flex-col min-h-screen">
            <TopBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectView={setActiveView}
              onOpenWebsite={() => switchWorkspace('site')}
              alerts={alerts}
              onMarkAlertsRead={handleMarkAlertsRead}
            />

        <main className="flex-1 p-4 sm:p-8 pb-20 md:pb-8 max-w-7xl mx-auto w-full space-y-8">
          {activeView === 'dashboard' && (
            <>
              <HeroDownloadBox
                aggregateSpeedBytes={aggregateSpeedBytes}
                activeCount={activeTasks.length}
                onStartUrlInput={handleStartUrlInput}
                onStartPresetDownload={handleStartPresetDownload}
                onOpenTutorials={() => setActiveView('tutorials')}
                onNotify={notify}
              />

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                <div className="lg:col-span-2 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <h2 className="font-bold text-lg text-white">
                        Téléchargements en cours
                      </h2>
                      <span className="text-xs font-mono tabular-nums font-semibold text-blue-400">
                        {activeTasks.length} actif{activeTasks.length > 1 ? 's' : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={handlePauseAll}
                        className="min-h-[36px] text-slate-300 hover:text-white px-3 py-1.5 rounded-lg bg-[#131b2e] border border-[#192237] hover:border-blue-500/40 transition-colors"
                      >
                        Tout suspendre
                      </button>
                      <button
                        type="button"
                        onClick={handleResumeAll}
                        className="min-h-[36px] text-slate-300 hover:text-white px-3 py-1.5 rounded-lg bg-[#131b2e] border border-[#192237] hover:border-blue-500/40 transition-colors"
                      >
                        Reprendre
                      </button>
                    </div>
                  </div>

                  {dashboardTasks.length === 0 ? (
                    <div className="bg-[#131b2e] border border-[#192237] rounded-2xl p-8 text-center space-y-2">
                      <p className="text-sm font-semibold text-white">
                        {searchQuery.trim()
                          ? 'Aucun téléchargement ne correspond à votre filtre'
                          : 'Aucun transfert actif pour le moment'}
                      </p>
                      <p className="text-xs text-slate-400 max-w-md mx-auto">
                        Collez ou glissez un ou plusieurs liens ci-dessus (GitHub, Dropbox, Google Drive, HTTP/HTTPS) ou lancez une ressource ci-dessous.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {dashboardTasks.map((task) => (
                        <DownloadCard
                          key={task.id}
                          task={task}
                          onPause={handlePauseTask}
                          onResume={handleResumeTask}
                          onDelete={handleDeleteTask}
                          onVerify={handleVerifyTask}
                        />
                      ))}
                      {tasks.length > 6 && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => setActiveView('downloads')}
                            className="text-xs font-semibold text-blue-400 hover:text-blue-300"
                          >
                            Voir les {tasks.length} téléchargements →
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <NetworkTelemetryPanel
                  diskUsage={diskUsage}
                  settings={settings}
                  aggregateSpeedBytes={aggregateSpeedBytes}
                  activeCount={activeTasks.length}
                  latencyMs={latencyMs}
                  onOpenTargetFolder={() => setTargetFolderOpen(true)}
                  onCycleRateLimit={handleCycleRateLimit}
                />
              </div>

              <MediaTrendsSection onDirectDownload={handleStartPresetDownload} />
            </>
          )}

          {activeView === 'search' && (
            <SearchView
              query={searchQuery}
              onQueryChange={setSearchQuery}
              tasks={tasks}
              onPause={handlePauseTask}
              onResume={handleResumeTask}
              onDelete={handleDeleteTask}
              onDirectDownloadPreset={handleStartPresetDownload}
            />
          )}

          {activeView === 'downloads' && (
            <DownloadsView
              tasks={tasks}
              onPause={handlePauseTask}
              onResume={handleResumeTask}
              onDelete={handleDeleteTask}
              onVerify={handleVerifyTask}
              onPauseAll={handlePauseAll}
              onResumeAll={handleResumeAll}
              onRetryFailed={handleRetryFailed}
              onClearCompleted={handleClearCompleted}
            />
          )}

          {activeView === 'alerts' && (
            <AlertsView
              alerts={alerts}
              onMarkAllRead={handleMarkAlertsRead}
              onClearAll={handleClearAlerts}
            />
          )}

          {activeView === 'tutorials' && (
            <TutorialsView
              onStartUrlInput={handleStartUrlInput}
              onStartPresetDownload={handleStartPresetDownload}
              onCycleRateLimit={handleCycleRateLimit}
              onOpenTargetFolder={() => setTargetFolderOpen(true)}
              onSelectView={setActiveView}
              onNotify={notify}
            />
          )}

          {activeView === 'software' && <SoftwareView onNotify={notify} />}

          {activeView === 'settings' && (
            <SettingsView settings={settings} onSaveSettings={handleSaveSettings} />
          )}
            </main>
          </div>

          <TargetFolderModal
            isOpen={targetFolderOpen}
            onClose={() => setTargetFolderOpen(false)}
          />
        </div>
      )}

      <OfflineIndicator />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}
