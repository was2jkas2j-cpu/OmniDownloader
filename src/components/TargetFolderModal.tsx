import React, { useEffect, useState } from 'react';
import { Download, FolderOpen, RefreshCw, X } from 'lucide-react';
import { StoredFileEntry } from '../types/downloader';
import { formatBytesFr, formatRelativeTimeFr } from '../utils/format';

interface TargetFolderModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TargetFolderModal({ isOpen, onClose }: TargetFolderModalProps) {
  const [folderPath, setFolderPath] = useState('');
  const [files, setFiles] = useState<StoredFileEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/files');
      if (res.ok) {
        const data = (await res.json()) as {
          folderPath: string;
          files: StoredFileEntry[];
        };
        setFolderPath(data.folderPath);
        setFiles(data.files);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      void fetchFiles();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="target-folder-title"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#131b2e] border border-[#222b42] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#192237] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <FolderOpen className="w-5 h-5 text-blue-400 shrink-0" />
            <div className="min-w-0">
              <h2 id="target-folder-title" className="font-bold text-base text-white">
                Répertoire cible du serveur
              </h2>
              <p className="text-xs text-slate-400 font-mono truncate">
                {folderPath || './downloads'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={fetchFiles}
              aria-label="Actualiser le dossier"
              className="w-9 h-9 rounded-xl bg-[#192237] hover:bg-[#222b42] text-slate-300 flex items-center justify-center transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="w-9 h-9 rounded-xl bg-[#192237] hover:bg-[#222b42] text-slate-300 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 max-h-[60vh] overflow-y-auto">
          {loading && files.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              Lecture du répertoire cible…
            </div>
          ) : files.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-semibold text-white">
                Aucun fichier finalisé dans le dossier
              </p>
              <p className="text-xs text-slate-400">
                Les fichiers téléchargés apparaîtront ici dès la fin de leur transfert.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#192237] border border-[#192237] rounded-xl overflow-hidden bg-[#0b1326]/50">
              {files.map((file) => (
                <div
                  key={file.name}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">
                      {file.name}
                    </div>
                    <div className="text-xs text-slate-400 font-mono tabular-nums mt-0.5 flex flex-wrap items-center gap-2">
                      <span>{formatBytesFr(file.sizeBytes)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTimeFr(file.modifiedAt)}</span>
                      {file.sha256 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>SHA-256 : {file.sha256.slice(0, 12)}…</span>
                        </>
                      )}
                    </div>
                  </div>

                  <a
                    href={`/api/files/${encodeURIComponent(file.name)}/download`}
                    download={file.name}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Télécharger</span>
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
