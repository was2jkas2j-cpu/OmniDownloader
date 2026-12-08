export type DownloadCategory = 'video' | 'audio' | 'iso' | 'doc';
export type DownloadStatus = 'active' | 'paused' | 'queued' | 'completed' | 'error';
export type NavView =
  | 'dashboard'
  | 'search'
  | 'downloads'
  | 'alerts'
  | 'tutorials'
  | 'software'
  | 'settings';
export type WorkspaceMode = 'site' | 'app';

export interface DownloadTask {
  id: string;
  filename: string;
  url: string;
  resolvedUrl?: string;
  sourceLabel: string;
  category: DownloadCategory;
  status: DownloadStatus;
  totalBytes: number;
  downloadedBytes: number;
  speedBytesPerSec: number;
  speedHistory: number[];
  sha256: string;
  verified: boolean;
  contentType?: string;
  httpStatus?: number;
  retryCount: number;
  errorMessage?: string;
  createdAt: string;
  completedAt?: string;
  isPreset?: boolean;
  presetId?: string;
}

export interface EngineSettings {
  rateLimitMBps: number;
  maxConcurrent: number;
  diskQuotaGb: number;
  autoVerifySha256: boolean;
  autoRetryErrors: boolean;
  autoSaveToBrowser: boolean;
  maxRetries: number;
  targetFolderDisplay: string;
}

export interface AlertItem {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

export interface DiskUsageInfo {
  usedBytes: number;
  fileCount: number;
  quotaBytes: number;
  folderPath: string;
}

export interface EngineSnapshot {
  tasks: DownloadTask[];
  settings: EngineSettings;
  alerts: AlertItem[];
  diskUsage: DiskUsageInfo;
}

export interface StoredFileEntry {
  name: string;
  sizeBytes: number;
  modifiedAt: string;
  taskId: string | null;
  sha256: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'info' | 'error';
}

export type DesktopPlatform = 'windows' | 'macos' | 'linux';

export interface DesktopPackageInfo {
  platform: DesktopPlatform;
  osLabel: string;
  filename: string;
  launcherName: string;
  requirements: string;
  sizeBytes: number;
  sha256: string;
  files: string[];
}

export interface SoftwareCatalogResponse {
  version: string;
  engineRating: string;
  packages: DesktopPackageInfo[];
}
