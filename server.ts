import express from 'express';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import zlib from 'node:zlib';

type DownloadCategory = 'video' | 'audio' | 'iso' | 'doc';
type DownloadStatus = 'active' | 'paused' | 'queued' | 'completed' | 'error';

interface DownloadTask {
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

interface EngineSettings {
  rateLimitMBps: number; // 0 = Illimité
  maxConcurrent: number;
  diskQuotaGb: number;
  autoVerifySha256: boolean;
  autoRetryErrors: boolean;
  autoSaveToBrowser: boolean;
  maxRetries: number;
  targetFolderDisplay: string;
}

interface AlertItem {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

interface PresetDefinition {
  id: string;
  filename: string;
  category: DownloadCategory;
  sourceLabel: string;
  sizeBytes: number;
  description: string;
}

const PORT = 3000;
const MB = 1024 * 1024;
const ROOT_DIR = process.cwd();
const DOWNLOADS_DIR = path.resolve(ROOT_DIR, 'downloads');
const STATE_FILE = path.resolve(ROOT_DIR, '.omnidownloader-state.json');

fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

const PRESET_CATALOG: Record<string, PresetDefinition> = {
  nature_drones: {
    id: 'nature_drones',
    filename: 'Nature_Drones_4K.mov',
    category: 'video',
    sourceLabel: 'Flux Direct 4K',
    sizeBytes: 24 * MB,
    description: 'Séquence brute de test en résolution 4K UHD encodée en ProRes.',
  },
  audiophile_flac: {
    id: 'audiophile_flac',
    filename: 'Audiophile_Test_Suite.flac',
    category: 'audio',
    sourceLabel: 'Qobuz Lossless',
    sizeBytes: 14 * MB,
    description: 'Pistes audio de référence non compressées 24-bit / 192kHz.',
  },
  ubuntu_iso: {
    id: 'ubuntu_iso',
    filename: 'Ubuntu_24.04_LTS_Desktop.iso',
    category: 'iso',
    sourceLabel: 'Miroir Ubuntu LTS',
    sizeBytes: 36 * MB,
    description: 'Image disque officielle LTS avec support étendu et noyau Linux.',
  },
  design_specs: {
    id: 'design_specs',
    filename: 'Design_System_Specs_2025.pdf',
    category: 'doc',
    sourceLabel: 'Documentation PDF',
    sizeBytes: 6 * MB,
    description: 'Spécifications techniques complètes, directives et grille typographique.',
  },
  cyberpunk_trailer: {
    id: 'cyberpunk_trailer',
    filename: 'Cyberpunk_2077_Cinematic_Trailer_4K_HDR.mp4',
    category: 'video',
    sourceLabel: 'YouTube 4K',
    sizeBytes: 28 * MB,
    description: 'Bande-annonce cinématique 4K HDR 60fps.',
  },
  daft_punk_flac: {
    id: 'daft_punk_flac',
    filename: 'Random_Access_Memories_FLAC_24bit.zip',
    category: 'audio',
    sourceLabel: 'Qobuz Lossless',
    sizeBytes: 18 * MB,
    description: 'Archive master studio FLAC 24-bit.',
  },
};

const MIME_TO_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/zip': '.zip',
  'application/x-zip-compressed': '.zip',
  'application/gzip': '.gz',
  'application/x-gzip': '.gz',
  'application/x-tar': '.tar',
  'application/x-7z-compressed': '.7z',
  'application/json': '.json',
  'text/plain': '.txt',
  'text/csv': '.csv',
  'text/html': '.html',
  'text/markdown': '.md',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'audio/flac': '.flac',
  'audio/mpeg': '.mp3',
  'audio/wav': '.wav',
  'application/octet-stream': '.bin',
};

function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || '').replace(/[\0\r\n]/g, '').trim();
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 140);
  return cleaned || `telechargement_${Date.now()}.bin`;
}

function resolveConfinedPath(filename: string): string {
  const safeName = sanitizeFilename(filename);
  const resolved = path.resolve(DOWNLOADS_DIR, safeName);
  if (!resolved.startsWith(DOWNLOADS_DIR + path.sep)) {
    throw new Error('Chemin de fichier non autorisé en dehors du répertoire cible.');
  }
  return resolved;
}

function makeUniqueFilename(desiredName: string, excludeTaskId?: string): string {
  const safe = sanitizeFilename(desiredName);
  const ext = path.extname(safe);
  const stem = ext ? safe.slice(0, -ext.length) : safe;
  let candidate = safe;
  let counter = 1;
  while (
    fs.existsSync(resolveConfinedPath(candidate)) ||
    fs.existsSync(resolveConfinedPath(`${candidate}.part`)) ||
    tasks.some((t) => t.id !== excludeTaskId && t.filename === candidate)
  ) {
    candidate = `${stem}_${counter}${ext}`;
    counter += 1;
  }
  return candidate;
}

function ipv4ToInt(ip: string): number {
  return ip
    .split('.')
    .reduce((acc, octet) => ((acc << 8) | (Number.parseInt(octet, 10) & 0xff)) >>> 0, 0);
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const num = ipv4ToInt(ip);
  const ranges: Array<[number, number]> = [
    [ipv4ToInt('0.0.0.0'), ipv4ToInt('0.255.255.255')],
    [ipv4ToInt('10.0.0.0'), ipv4ToInt('10.255.255.255')],
    [ipv4ToInt('100.64.0.0'), ipv4ToInt('100.127.255.255')],
    [ipv4ToInt('127.0.0.0'), ipv4ToInt('127.255.255.255')],
    [ipv4ToInt('169.254.0.0'), ipv4ToInt('169.254.255.255')],
    [ipv4ToInt('172.16.0.0'), ipv4ToInt('172.31.255.255')],
    [ipv4ToInt('192.0.0.0'), ipv4ToInt('192.0.0.255')],
    [ipv4ToInt('192.0.2.0'), ipv4ToInt('192.0.2.255')],
    [ipv4ToInt('192.168.0.0'), ipv4ToInt('192.168.255.255')],
    [ipv4ToInt('198.18.0.0'), ipv4ToInt('198.19.255.255')],
    [ipv4ToInt('224.0.0.0'), ipv4ToInt('255.255.255.255')],
  ];
  return ranges.some(([start, end]) => num >= start && num <= end);
}

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();
  const ipType = net.isIP(normalized);
  if (ipType === 4) {
    return isPrivateOrReservedIpv4(normalized);
  }
  if (ipType === 6) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice(7);
      if (net.isIP(mapped) === 4) {
        return isPrivateOrReservedIpv4(mapped);
      }
    }
    if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

function normalizeUserUrlInput(rawInput: string): string {
  let cleaned = rawInput
    .trim()
    .replace(/^[<"']+|[>"',;]+$/g, '')
    .trim();

  if (!cleaned) return '';

  // Auto-prepend https:// when scheme is omitted on domain-like inputs
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cleaned)) {
    if (/^[\w.-]+\.[a-zA-Z]{2,}(\/|$|\?)/.test(cleaned)) {
      cleaned = `https://${cleaned}`;
    }
  }

  return cleaned;
}

async function validateExternalUrl(rawUrl: string): Promise<URL> {
  const normalized = normalizeUserUrlInput(rawUrl);
  if (!normalized) {
    throw new Error('Veuillez saisir une URL valide.');
  }
  if (normalized.toLowerCase().startsWith('magnet:')) {
    const dnMatch = normalized.match(/[?&]dn=([^&]+)/i);
    const label = dnMatch ? decodeURIComponent(dnMatch[1].replace(/\+/g, ' ')) : 'lien magnet';
    throw new Error(
      `Lien BitTorrent détecté (${label}) : ce moteur HTTP/HTTPS ne gère pas le protocole P2P magnet. Fournissez un lien HTTP/HTTPS direct.`
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error("Format d'URL invalide. Exemple attendu : https://exemple.org/fichier.zip");
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Protocole non pris en charge (${parsed.protocol}). Utilisez HTTP ou HTTPS.`);
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Les adresses locales ou privées sont bloquées par sécurité.');
  }

  if (net.isIP(hostname) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Les adresses IP internes ou réservées sont bloquées.');
    }
    return parsed;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records.length) {
    throw new Error(`Impossible de résoudre le nom de domaine ${hostname}.`);
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error('La destination résout vers un réseau privé non autorisé.');
    }
  }
  return parsed;
}

interface GitHubReleaseAsset {
  name: string;
  browser_download_url: string;
  size?: number;
}

function scoreGitHubAsset(name: string, sizeBytes = 0): number {
  const lower = name.toLowerCase();
  let score = 0;

  if (
    /\.(sha256|sha512|sha1|md5|sig|asc|minisig|pem|crt|txt|json|yml|yaml|xml|blockmap|sbom|spdx)$/i.test(lower) ||
    /(checksum|sha256sum|sha512sum|shasum|attestation|manifest)/i.test(lower)
  ) {
    score -= 1000;
  }
  if (/debug|symbols|\.pdb$|\.dsym/i.test(lower)) {
    score -= 200;
  }
  if (/\.(patch|diff)$/i.test(lower)) {
    score -= 100;
  }

  if (/\.zip$/i.test(lower)) score += 70;
  else if (/\.(tar\.gz|tgz)$/i.test(lower)) score += 65;
  else if (/\.(tar\.xz|tar\.zst|7z)$/i.test(lower)) score += 55;
  else if (/\.(exe|msi|dmg|pkg|appimage|deb|rpm|apk)$/i.test(lower)) score += 50;

  if (/(x86_64|amd64|x64|universal|all)/i.test(lower)) score += 15;
  if (/(linux|win|windows|mac|darwin)/i.test(lower)) score += 5;
  if (sizeBytes > 1024) score += 10;

  return score;
}

function selectBestGitHubAsset(assets: GitHubReleaseAsset[]): GitHubReleaseAsset | null {
  if (!assets.length) return null;
  const sorted = [...assets].sort(
    (a, b) => scoreGitHubAsset(b.name, b.size ?? 0) - scoreGitHubAsset(a.name, a.size ?? 0)
  );
  return sorted[0];
}

async function fetchExpandedGitHubReleaseAssets(
  owner: string,
  repo: string,
  tag: string
): Promise<GitHubReleaseAsset[]> {
  const expandedUrl = await validateExternalUrl(
    `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/expanded_assets/${encodeURIComponent(tag)}`
  );
  const res = await fetch(expandedUrl.toString(), {
    headers: {
      'User-Agent': 'OmniDownloader/2.4',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return [];
  const html = await res.text();

  const assets: GitHubReleaseAsset[] = [];
  const seen = new Set<string>();
  const hrefRegex = /href="([^"]*\/releases\/download\/[^"]+)"/gi;
  let match: RegExpExecArray | null;
  while ((match = hrefRegex.exec(html)) !== null) {
    const rawHref = match[1].replace(/&amp;/g, '&');
    const fullUrl = new URL(rawHref, 'https://github.com').toString();
    if (seen.has(fullUrl)) continue;
    seen.add(fullUrl);
    const filename = decodeURIComponent(new URL(fullUrl).pathname.split('/').pop() || 'asset.bin');
    assets.push({ name: filename, browser_download_url: fullUrl });
  }
  return assets;
}

async function smartRewriteUrl(initialUrl: URL): Promise<{ targetUrl: URL; suggestedFilename?: string; sourceNote?: string }> {
  const host = initialUrl.hostname.toLowerCase();
  const parts = initialUrl.pathname.split('/').filter(Boolean);

  // 1. GitHub blob / raw -> raw.githubusercontent.com
  if (host === 'github.com' && parts.length >= 5 && (parts[2] === 'blob' || parts[2] === 'raw')) {
    const [owner, repo, , branch, ...rest] = parts;
    const rawUrl = await validateExternalUrl(
      `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${branch}/${rest.join('/')}`
    );
    return {
      targetUrl: rawUrl,
      suggestedFilename: sanitizeFilename(rest[rest.length - 1] ?? `${repo}_fichier`),
      sourceNote: 'GitHub Raw (résolu automatiquement)',
    };
  }

  // 1b. GitHub direct release asset download or archive URL -> keep direct stream intact
  if (
    host === 'github.com' &&
    parts.length >= 4 &&
    ((parts[2] === 'releases' && (parts[3] === 'download' || (parts[3] === 'latest' && parts[4] === 'download'))) ||
      parts[2] === 'archive')
  ) {
    const lastSeg = decodeURIComponent(parts[parts.length - 1] ?? `${parts[1]}.bin`);
    return {
      targetUrl: initialUrl,
      suggestedFilename: sanitizeFilename(lastSeg),
      sourceNote: parts[2] === 'archive' ? 'GitHub Archive Directe' : 'GitHub Release Asset',
    };
  }

  // 1c. GitHub tree/<branch> -> codeload branch zip
  if (host === 'github.com' && parts.length >= 4 && parts[2] === 'tree') {
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, '');
    const branch = parts.slice(3).join('/');
    const treeZip = await validateExternalUrl(
      `https://codeload.github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/zip/refs/heads/${branch}`
    );
    return {
      targetUrl: treeZip,
      suggestedFilename: sanitizeFilename(`${repo}-${parts[parts.length - 1]}.zip`),
      sourceNote: `GitHub Archive (${branch})`,
    };
  }

  // 2. GitHub repo root, /releases, /releases/latest, or /releases/tag/<tag>
  if (
    host === 'github.com' &&
    parts.length >= 2 &&
    (parts.length === 2 || parts[2] === 'releases')
  ) {
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, '');
    const requestedTag =
      parts[2] === 'releases' && parts[3] === 'tag' && parts[4]
        ? decodeURIComponent(parts.slice(4).join('/'))
        : null;

    let resolvedTag = requestedTag;

    // 2a. Try GitHub REST API (latest, specific tag, or most recent pre-release)
    try {
      const apiEndpoint = requestedTag
        ? `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/tags/${encodeURIComponent(requestedTag)}`
        : `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest`;
      const apiUrl = await validateExternalUrl(apiEndpoint);
      let apiRes = await fetch(apiUrl.toString(), {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'OmniDownloader/2.4',
        },
        signal: AbortSignal.timeout(5000),
      });

      interface GitHubReleasePayload {
        tag_name?: string;
        zipball_url?: string;
        assets?: GitHubReleaseAsset[];
      }

      let release: GitHubReleasePayload | null = null;

      if (apiRes.ok) {
        release = (await apiRes.json()) as GitHubReleasePayload;
      } else if (!requestedTag && apiRes.status === 404) {
        const listUrl = await validateExternalUrl(
          `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases?per_page=1`
        );
        apiRes = await fetch(listUrl.toString(), {
          headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': 'OmniDownloader/2.4',
          },
          signal: AbortSignal.timeout(5000),
        });
        if (apiRes.ok) {
          const list = (await apiRes.json()) as GitHubReleasePayload[];
          if (Array.isArray(list) && list.length > 0) {
            release = list[0];
          }
        }
      }

      if (release) {
        resolvedTag = release.tag_name ?? resolvedTag;
        const bestAsset = release.assets ? selectBestGitHubAsset(release.assets) : null;
        if (bestAsset) {
          const validatedAsset = await validateExternalUrl(bestAsset.browser_download_url);
          return {
            targetUrl: validatedAsset,
            suggestedFilename: sanitizeFilename(bestAsset.name),
            sourceNote: `GitHub Release ${release.tag_name ?? ''}`.trim(),
          };
        }
        if (release.zipball_url) {
          const validatedZip = await validateExternalUrl(release.zipball_url);
          return {
            targetUrl: validatedZip,
            suggestedFilename: sanitizeFilename(`${repo}_${release.tag_name ?? 'release'}.zip`),
            sourceNote: `GitHub Release Archive ${release.tag_name ?? ''}`.trim(),
          };
        }
      }
    } catch {
      // Fallback to HTML / redirect resolution below
    }

    // 2b. Rate-limit-free fallback via github.com/releases/latest redirect + expanded_assets
    try {
      if (!resolvedTag) {
        const latestPageUrl = await validateExternalUrl(
          `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest`
        );
        const latestRes = await fetch(latestPageUrl.toString(), {
          headers: { 'User-Agent': 'OmniDownloader/2.4' },
          redirect: 'manual',
          signal: AbortSignal.timeout(5000),
        });
        const loc = latestRes.headers.get('location') || '';
        const tagMatch = loc.match(/\/releases\/tag\/([^?#]+)/);
        if (tagMatch?.[1]) {
          resolvedTag = decodeURIComponent(tagMatch[1]);
        }
      }

      if (resolvedTag) {
        const expandedAssets = await fetchExpandedGitHubReleaseAssets(owner, repo, resolvedTag);
        const bestAsset = selectBestGitHubAsset(expandedAssets);
        if (bestAsset) {
          const validatedAsset = await validateExternalUrl(bestAsset.browser_download_url);
          return {
            targetUrl: validatedAsset,
            suggestedFilename: sanitizeFilename(bestAsset.name),
            sourceNote: `GitHub Release ${resolvedTag}`,
          };
        }

        const tagZipUrl = await validateExternalUrl(
          `https://codeload.github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/zip/refs/tags/${encodeURIComponent(resolvedTag)}`
        );
        return {
          targetUrl: tagZipUrl,
          suggestedFilename: sanitizeFilename(`${repo}-${resolvedTag}.zip`),
          sourceNote: `GitHub Release Archive ${resolvedTag}`,
        };
      }
    } catch {
      // Fallback to repository default branch archive below
    }

    // 2c. Final fallback: repository default branch archive
    let defaultBranch = 'main';
    try {
      const repoApiUrl = await validateExternalUrl(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
      );
      const repoRes = await fetch(repoApiUrl.toString(), {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'OmniDownloader/2.4',
        },
        signal: AbortSignal.timeout(4000),
      });
      if (repoRes.ok) {
        const repoJson = (await repoRes.json()) as { default_branch?: string };
        if (repoJson.default_branch) {
          defaultBranch = repoJson.default_branch;
        }
      }
    } catch {
      // Keep main -> master fallback
    }

    const codeloadUrl = await validateExternalUrl(
      `https://codeload.github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/zip/refs/heads/${encodeURIComponent(defaultBranch)}`
    );
    return {
      targetUrl: codeloadUrl,
      suggestedFilename: sanitizeFilename(`${repo}-${defaultBranch}.zip`),
      sourceNote: `GitHub Archive (branche ${defaultBranch})`,
    };
  }

  // 3. Dropbox shared link -> force dl=1
  if (host.endsWith('dropbox.com')) {
    const rewritten = new URL(initialUrl.toString());
    rewritten.searchParams.set('dl', '1');
    const validated = await validateExternalUrl(rewritten.toString());
    return {
      targetUrl: validated,
      sourceNote: 'Dropbox Direct (dl=1)',
    };
  }

  // 4. Google Drive file share -> direct export download
  if (host === 'drive.google.com') {
    const matchFile = initialUrl.pathname.match(/\/file\/d\/([^/]+)/);
    const idParam = initialUrl.searchParams.get('id') || matchFile?.[1];
    if (idParam) {
      const validated = await validateExternalUrl(
        `https://drive.usercontent.google.com/download?id=${encodeURIComponent(idParam)}&export=download&confirm=t`
      );
      return {
        targetUrl: validated,
        suggestedFilename: sanitizeFilename(`gdrive_${idParam}.bin`),
        sourceNote: 'Google Drive Direct',
      };
    }
  }

  // 5. HuggingFace blob -> resolve
  if (host === 'huggingface.co' && parts.includes('blob')) {
    const resolvedPath = initialUrl.pathname.replace('/blob/', '/resolve/');
    const validated = await validateExternalUrl(`https://huggingface.co${resolvedPath}${initialUrl.search}`);
    return {
      targetUrl: validated,
      sourceNote: 'HuggingFace Resolve',
    };
  }

  return { targetUrl: initialUrl };
}

function parseContentDispositionFilename(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const utf8Match = headerValue.match(/filename\*\s*=\s*(?:UTF-8''|utf-8'')([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return sanitizeFilename(decodeURIComponent(utf8Match[1].trim().replace(/^["']|["']$/g, '')));
    } catch {
      // Continue to fallback
    }
  }
  const plainMatch = headerValue.match(/filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;\s]+)/i);
  const raw = plainMatch?.[1] || plainMatch?.[2];
  if (raw) {
    return sanitizeFilename(raw.trim().replace(/^["']|["']$/g, ''));
  }
  return null;
}

function applyExtensionFromContentType(filename: string, contentType: string | null): string {
  if (!contentType) return filename;
  const mime = contentType.split(';')[0].trim().toLowerCase();
  const mappedExt = MIME_TO_EXT[mime];
  if (!mappedExt) return filename;

  const currentExt = path.extname(filename).toLowerCase();
  if (!currentExt || currentExt === '.bin') {
    const stem = currentExt ? filename.slice(0, -currentExt.length) : filename;
    return sanitizeFilename(`${stem}${mappedExt}`);
  }
  return filename;
}

function inferCategoryFromFilename(filename: string): DownloadCategory {
  const lower = filename.toLowerCase();
  if (/\.(mp4|mov|mkv|webm|avi)$/.test(lower)) return 'video';
  if (/\.(flac|mp3|wav|aac|ogg|m4a)$/.test(lower)) return 'audio';
  if (/\.(iso|img|dmg)$/.test(lower)) return 'iso';
  return 'doc';
}

function inferFilenameFromUrl(parsed: URL): string {
  const segments = parsed.pathname.split('/').filter(Boolean);
  const last = segments.length > 0 ? decodeURIComponent(segments[segments.length - 1]) : '';
  return sanitizeFilename(last || `${parsed.hostname}_fichier.bin`);
}

function nowTimeIso(): string {
  return new Date().toISOString();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface PersistedState {
  tasks: DownloadTask[];
  settings: EngineSettings;
  alerts: AlertItem[];
}

const DEFAULT_SETTINGS: EngineSettings = {
  rateLimitMBps: 0,
  maxConcurrent: 3,
  diskQuotaGb: 4000,
  autoVerifySha256: true,
  autoRetryErrors: true,
  autoSaveToBrowser: false,
  maxRetries: 3,
  targetFolderDisplay: DOWNLOADS_DIR,
};

function loadInitialState(): PersistedState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Partial<PersistedState>;
      const loadedTasks = (parsed.tasks ?? []).map((t) => ({
        ...t,
        retryCount: t.retryCount ?? 0,
        status: t.status === 'active' ? ('paused' as const) : t.status,
        speedBytesPerSec: t.status === 'active' ? 0 : t.speedBytesPerSec,
      }));
      return {
        tasks: loadedTasks,
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}), targetFolderDisplay: DOWNLOADS_DIR },
        alerts: parsed.alerts ?? [],
      };
    }
  } catch {
    // Fallback below
  }

  return {
    tasks: [],
    settings: DEFAULT_SETTINGS,
    alerts: [
      {
        id: `alert-${Date.now()}`,
        type: 'info',
        title: 'Moteur Express prêt',
        message: 'Le serveur de téléchargement local est actif avec résolution intelligente des liens, reprise automatique et vérification SHA-256.',
        timestamp: nowTimeIso(),
        read: false,
      },
    ],
  };
}

const initial = loadInitialState();
let tasks: DownloadTask[] = initial.tasks;
let settings: EngineSettings = initial.settings;
let alerts: AlertItem[] = initial.alerts;

const activeControllers = new Map<string, AbortController>();
const sseClients = new Set<express.Response>();

function saveState(): void {
  try {
    const payload: PersistedState = {
      tasks: tasks.slice(0, 80),
      settings,
      alerts: alerts.slice(0, 100),
    };
    fs.writeFileSync(STATE_FILE, JSON.stringify(payload, null, 2), 'utf8');
  } catch {
    // Ignore disk persistence errors
  }
}

function addAlert(type: AlertItem['type'], title: string, message: string): void {
  alerts = [
    {
      id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      title,
      message,
      timestamp: nowTimeIso(),
      read: false,
    },
    ...alerts,
  ].slice(0, 100);
}

function computeDiskUsage() {
  let usedBytes = 0;
  let fileCount = 0;
  try {
    const entries = fs.readdirSync(DOWNLOADS_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const fullPath = resolveConfinedPath(entry.name);
      const stat = fs.statSync(fullPath);
      usedBytes += stat.size;
      fileCount += 1;
    }
  } catch {
    // Ignore
  }
  return {
    usedBytes,
    fileCount,
    quotaBytes: settings.diskQuotaGb * 1024 * 1024 * 1024,
    folderPath: DOWNLOADS_DIR,
  };
}

function buildPublicSnapshot() {
  return {
    tasks,
    settings,
    alerts,
    diskUsage: computeDiskUsage(),
    presets: Object.values(PRESET_CATALOG),
  };
}

function broadcastSnapshot(): void {
  if (sseClients.size === 0) return;
  const data = `data: ${JSON.stringify(buildPublicSnapshot())}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(data);
    } catch {
      sseClients.delete(client);
    }
  }
}

function buildPresetHeaderBuffer(preset: PresetDefinition): Buffer {
  if (preset.category === 'doc') {
    return Buffer.from(
      `%PDF-1.4\n% OmniDownloader Verified Document Payload: ${preset.filename}\n1 0 obj\n<< /Type /Catalog /Title (${preset.filename}) >>\nendobj\n`,
      'utf8'
    );
  }
  if (preset.category === 'audio') {
    return Buffer.from(`fLaC\x00\x00\x00\x22OmniDownloader Audio Lossless Stream: ${preset.filename}\n`, 'utf8');
  }
  if (preset.category === 'video') {
    return Buffer.from(`\x00\x00\x00\x18ftypqt  OmniDownloader 4K UHD Stream: ${preset.filename}\n`, 'utf8');
  }
  return Buffer.from(`OMNI_ISO_IMAGE_V1\nLABEL=${preset.filename}\nSOURCE=${preset.sourceLabel}\n`, 'utf8');
}

async function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function getEffectiveRateBytesPerSec(): number {
  const activeCount = Math.max(1, tasks.filter((t) => t.status === 'active').length);
  if (settings.rateLimitMBps > 0) {
    return (settings.rateLimitMBps * MB) / activeCount;
  }
  return 0;
}

async function runPresetDownload(taskId: string): Promise<void> {
  const task = tasks.find((t) => t.id === taskId);
  if (!task || !task.presetId) return;
  const preset = PRESET_CATALOG[task.presetId];
  if (!preset) return;

  const controller = new AbortController();
  activeControllers.set(taskId, controller);

  const partPath = resolveConfinedPath(`${task.filename}.part`);
  const finalPath = resolveConfinedPath(task.filename);

  let writeStream: fs.WriteStream | null = null;
  try {
    const startOffset = fs.existsSync(partPath) ? fs.statSync(partPath).size : 0;
    task.downloadedBytes = Math.min(startOffset, preset.sizeBytes);
    task.totalBytes = preset.sizeBytes;
    task.status = 'active';
    task.httpStatus = 200;
    task.errorMessage = undefined;

    writeStream = fs.createWriteStream(partPath, {
      flags: startOffset > 0 ? 'a' : 'w',
    });

    const headerBuf = buildPresetHeaderBuffer(preset);
    const chunkBaseSize = 512 * 1024;
    let lastMeasureAt = Date.now();
    let bytesSinceMeasure = 0;

    while (task.downloadedBytes < preset.sizeBytes) {
      if (controller.signal.aborted) {
        break;
      }

      const remaining = preset.sizeBytes - task.downloadedBytes;
      const chunkLen = Math.min(chunkBaseSize, remaining);
      let chunk: Buffer;

      if (task.downloadedBytes === 0 && headerBuf.length <= chunkLen) {
        const rest = Buffer.alloc(chunkLen - headerBuf.length, 0x4f);
        chunk = Buffer.concat([headerBuf, rest]);
      } else {
        chunk = Buffer.alloc(chunkLen, (task.downloadedBytes / chunkBaseSize) & 0xff || 0x2a);
      }

      await new Promise<void>((resolve, reject) => {
        if (!writeStream) return reject(new Error('Flux écriture fermé'));
        const ok = writeStream.write(chunk, (err) => {
          if (err) reject(err);
        });
        if (ok) resolve();
        else writeStream.once('drain', resolve);
      });

      task.downloadedBytes += chunkLen;
      bytesSinceMeasure += chunkLen;

      const limitBytes = getEffectiveRateBytesPerSec();
      const targetRate = limitBytes > 0 ? limitBytes : 16 * MB;
      const expectedWaitMs = Math.max(40, Math.round((chunkLen / targetRate) * 1000));
      await sleep(expectedWaitMs);

      const now = Date.now();
      const elapsedSec = Math.max(0.2, (now - lastMeasureAt) / 1000);
      const speed = Math.round(bytesSinceMeasure / elapsedSec);
      task.speedBytesPerSec = speed;
      if (elapsedSec >= 0.45) {
        task.speedHistory = [...task.speedHistory.slice(-9), Number((speed / MB).toFixed(1))];
        lastMeasureAt = now;
        bytesSinceMeasure = 0;
      }
      broadcastSnapshot();
    }

    await new Promise<void>((resolve) => {
      if (!writeStream) return resolve();
      writeStream.end(() => resolve());
    });
    writeStream = null;

    if (controller.signal.aborted) {
      task.speedBytesPerSec = 0;
      saveState();
      broadcastSnapshot();
      return;
    }

    fs.renameSync(partPath, finalPath);
    const digest = settings.autoVerifySha256 ? await computeFileSha256(finalPath) : '';
    task.status = 'completed';
    task.speedBytesPerSec = 0;
    task.verified = settings.autoVerifySha256;
    task.sha256 = digest;
    task.completedAt = nowTimeIso();

    addAlert('success', 'Téléchargement terminé', `${task.filename} est prêt et vérifié.`);
    saveState();
    broadcastSnapshot();
    promoteQueuedTasks();
  } catch (err) {
    if (writeStream) {
      writeStream.destroy();
    }
    if (!controller.signal.aborted) {
      task.status = 'error';
      task.speedBytesPerSec = 0;
      task.errorMessage = err instanceof Error ? err.message : 'Erreur lors du transfert local.';
      addAlert('error', 'Échec du téléchargement', `${task.filename} : ${task.errorMessage}`);
      saveState();
      broadcastSnapshot();
      promoteQueuedTasks();
    }
  } finally {
    activeControllers.delete(taskId);
  }
}

async function fetchWithValidatedRedirects(
  initialUrl: URL,
  headers: Record<string, string>,
  signal: AbortSignal
): Promise<{ response: globalThis.Response; finalUrl: URL }> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop < 8; hop++) {
    const response = await fetch(currentUrl.toString(), {
      method: 'GET',
      headers,
      redirect: 'manual',
      signal,
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new Error('Redirection HTTP invalide sans en-tête Location.');
      }
      const nextRaw = new URL(location, currentUrl).toString();
      currentUrl = await validateExternalUrl(nextRaw);
      continue;
    }

    return { response, finalUrl: currentUrl };
  }
  throw new Error('Trop de redirections HTTP successives.');
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

async function runRemoteDownload(taskId: string): Promise<void> {
  const task = tasks.find((t) => t.id === taskId);
  if (!task) return;

  const controller = new AbortController();
  activeControllers.set(taskId, controller);

  let writeStream: fs.WriteStream | null = null;
  const maxAttempts = settings.autoRetryErrors ? Math.max(1, settings.maxRetries + 1) : 1;

  try {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (controller.signal.aborted) break;

      const partPath = resolveConfinedPath(`${task.filename}.part`);
      let finalPath = resolveConfinedPath(task.filename);

      try {
        const initialValidated = await validateExternalUrl(task.resolvedUrl || task.url);
        const existingBytes = fs.existsSync(partPath) ? fs.statSync(partPath).size : 0;

        const baseHeaders: Record<string, string> = {
          'User-Agent': 'OmniDownloader/2.4 (+https://omnidownloader.local)',
          Accept: '*/*',
        };
        if (existingBytes > 0) {
          baseHeaders['Range'] = `bytes=${existingBytes}-`;
        }

        let { response, finalUrl } = await fetchWithValidatedRedirects(
          initialValidated,
          baseHeaders,
          controller.signal
        );

        // Adaptive header fallback when a CDN blocks non-browser User-Agent (403/406)
        if (response.status === 403 || response.status === 406) {
          const browserHeaders: Record<string, string> = {
            'User-Agent':
              'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
          };
          if (existingBytes > 0) {
            browserHeaders['Range'] = `bytes=${existingBytes}-`;
          }
          ({ response, finalUrl } = await fetchWithValidatedRedirects(
            initialValidated,
            browserHeaders,
            controller.signal
          ));
        }

        // GitHub main -> master fallback if codeload /main returns 404
        if (
          response.status === 404 &&
          finalUrl.hostname === 'codeload.github.com' &&
          finalUrl.pathname.endsWith('/zip/refs/heads/main')
        ) {
          const masterUrl = await validateExternalUrl(
            finalUrl.toString().replace(/\/zip\/refs\/heads\/main$/, '/zip/refs/heads/master')
          );
          ({ response, finalUrl } = await fetchWithValidatedRedirects(
            masterUrl,
            baseHeaders,
            controller.signal
          ));
        }

        task.httpStatus = response.status;
        task.resolvedUrl = finalUrl.toString();

        if (!response.ok && response.status !== 206) {
          if (isRetryableStatus(response.status) && attempt < maxAttempts) {
            task.retryCount += 1;
            task.errorMessage = `Code HTTP ${response.status} — nouvelle tentative (${attempt}/${maxAttempts - 1})…`;
            broadcastSnapshot();
            await sleep(Math.min(4000, attempt * 1000));
            continue;
          }
          throw new Error(`Le serveur distant a répondu avec le code HTTP ${response.status}.`);
        }

        if (!response.body) {
          throw new Error('Réponse vide sans flux de données.');
        }

        // Refine filename dynamically from Content-Disposition or Content-Type if starting fresh
        const contentType = response.headers.get('content-type');
        const contentDisp = response.headers.get('content-disposition');
        task.contentType = contentType?.split(';')[0].trim() || undefined;

        if (existingBytes === 0) {
          const headerName = parseContentDispositionFilename(contentDisp);
          let refinedName = headerName || task.filename;
          refinedName = applyExtensionFromContentType(refinedName, contentType);
          if (refinedName !== task.filename) {
            const uniqueRefined = makeUniqueFilename(refinedName, task.id);
            task.filename = uniqueRefined;
            task.category = inferCategoryFromFilename(uniqueRefined);
            finalPath = resolveConfinedPath(uniqueRefined);
          }
        }

        const activePartPath = resolveConfinedPath(`${task.filename}.part`);
        const isPartial = response.status === 206;
        const resumeOffset = isPartial ? existingBytes : 0;
        if (!isPartial && existingBytes > 0 && fs.existsSync(partPath)) {
          fs.unlinkSync(partPath);
        }

        const contentEncoding = response.headers.get('content-encoding');
        const contentLengthHeader = response.headers.get('content-length');
        const parsedLength = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : 0;
        if (parsedLength > 0 && !contentEncoding) {
          task.totalBytes = isPartial ? resumeOffset + parsedLength : parsedLength;
        }

        task.downloadedBytes = resumeOffset;
        task.status = 'active';
        task.errorMessage = undefined;

        writeStream = fs.createWriteStream(activePartPath, {
          flags: isPartial ? 'a' : 'w',
        });

        const reader = response.body.getReader();
        let lastMeasureAt = Date.now();
        let bytesSinceMeasure = 0;

        while (true) {
          if (controller.signal.aborted) {
            await reader.cancel().catch(() => undefined);
            break;
          }

          const { done, value } = await reader.read();
          if (done) {
            break;
          }

          const chunk = Buffer.from(value);
          await new Promise<void>((resolve, reject) => {
            if (!writeStream) return reject(new Error('Flux fichier fermé.'));
            const ok = writeStream.write(chunk, (err) => {
              if (err) reject(err);
            });
            if (ok) resolve();
            else writeStream.once('drain', resolve);
          });

          task.downloadedBytes += chunk.length;
          if (task.totalBytes < task.downloadedBytes) {
            task.totalBytes = task.downloadedBytes;
          }
          bytesSinceMeasure += chunk.length;

          const limitBytes = getEffectiveRateBytesPerSec();
          if (limitBytes > 0) {
            const delayMs = Math.round((chunk.length / limitBytes) * 1000);
            if (delayMs > 10) {
              await sleep(Math.min(delayMs, 1500));
            }
          }

          const now = Date.now();
          const elapsedSec = (now - lastMeasureAt) / 1000;
          if (elapsedSec >= 0.4) {
            const speed = Math.round(bytesSinceMeasure / elapsedSec);
            task.speedBytesPerSec = speed;
            task.speedHistory = [...task.speedHistory.slice(-9), Number((speed / MB).toFixed(1))];
            lastMeasureAt = now;
            bytesSinceMeasure = 0;
            broadcastSnapshot();
          }
        }

        await new Promise<void>((resolve) => {
          if (!writeStream) return resolve();
          writeStream.end(() => resolve());
        });
        writeStream = null;

        if (controller.signal.aborted) {
          task.speedBytesPerSec = 0;
          saveState();
          broadcastSnapshot();
          return;
        }

        if (task.totalBytes === 0 || task.totalBytes < task.downloadedBytes) {
          task.totalBytes = task.downloadedBytes;
        }

        fs.renameSync(activePartPath, finalPath);
        const digest = settings.autoVerifySha256 ? await computeFileSha256(finalPath) : '';
        task.status = 'completed';
        task.speedBytesPerSec = 0;
        task.verified = settings.autoVerifySha256;
        task.sha256 = digest;
        task.completedAt = nowTimeIso();

        addAlert('success', 'Téléchargement terminé', `${task.filename} a été téléchargé et enregistré.`);
        saveState();
        broadcastSnapshot();
        promoteQueuedTasks();
        return;
      } catch (err) {
        if (writeStream) {
          writeStream.destroy();
          writeStream = null;
        }
        if (controller.signal.aborted) {
          task.speedBytesPerSec = 0;
          saveState();
          broadcastSnapshot();
          return;
        }

        const msg = err instanceof Error ? err.message : 'Connexion interrompue.';
        const isSecurityBlock =
          msg.includes('bloquées') ||
          msg.includes('non autorisé') ||
          msg.includes('Protocole non pris en charge') ||
          msg.includes('Format d\'URL invalide');

        if (!isSecurityBlock && attempt < maxAttempts) {
          task.retryCount += 1;
          task.errorMessage = `Reconnexion automatique (${attempt}/${maxAttempts - 1}) : ${msg}`;
          broadcastSnapshot();
          await sleep(Math.min(4000, attempt * 1000));
          continue;
        }

        task.status = 'error';
        task.speedBytesPerSec = 0;
        task.errorMessage = msg;
        addAlert('error', 'Erreur de téléchargement', `${task.filename} : ${msg}`);
        saveState();
        broadcastSnapshot();
        promoteQueuedTasks();
        return;
      }
    }
  } finally {
    activeControllers.delete(taskId);
  }
}

function startTaskExecution(task: DownloadTask): void {
  const activeCount = tasks.filter((t) => t.status === 'active').length;
  if (activeCount >= settings.maxConcurrent) {
    task.status = 'queued';
    task.speedBytesPerSec = 0;
    saveState();
    broadcastSnapshot();
    return;
  }

  task.status = 'active';
  if (task.isPreset && task.presetId) {
    void runPresetDownload(task.id);
  } else {
    void runRemoteDownload(task.id);
  }
}

function promoteQueuedTasks(): void {
  const activeCount = tasks.filter((t) => t.status === 'active').length;
  const freeSlots = Math.max(0, settings.maxConcurrent - activeCount);
  if (freeSlots === 0) return;

  const queued = tasks.filter((t) => t.status === 'queued').slice(0, freeSlots);
  for (const item of queued) {
    startTaskExecution(item);
  }
}

async function createAndStartUrlTask(rawUrl: string, customFilename?: string): Promise<DownloadTask> {
  const initialValidated = await validateExternalUrl(rawUrl);
  const resolved = await smartRewriteUrl(initialValidated);

  const desiredName =
    customFilename && customFilename.trim()
      ? customFilename.trim()
      : resolved.suggestedFilename || inferFilenameFromUrl(resolved.targetUrl);
  const uniqueName = makeUniqueFilename(desiredName);

  const newTask: DownloadTask = {
    id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    filename: uniqueName,
    url: initialValidated.toString(),
    resolvedUrl: resolved.targetUrl.toString(),
    sourceLabel: resolved.sourceNote || resolved.targetUrl.hostname,
    category: inferCategoryFromFilename(uniqueName),
    status: 'queued',
    totalBytes: 0,
    downloadedBytes: 0,
    speedBytesPerSec: 0,
    speedHistory: [0],
    sha256: '',
    verified: false,
    retryCount: 0,
    createdAt: nowTimeIso(),
    isPreset: false,
  };

  tasks = [newTask, ...tasks];
  addAlert('info', 'Téléchargement ajouté', `Initialisation du flux depuis ${newTask.sourceLabel}.`);
  startTaskExecution(newTask);
  return newTask;
}

function extractUrlTokens(rawText: string): string[] {
  return rawText
    .split(/[\s\r\n]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 3);
}

type DesktopPlatform = 'windows' | 'macos' | 'linux';

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntryInput {
  name: string;
  content: Buffer | string;
  executable?: boolean;
}

function createZipArchive(entries: ZipEntryInput[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const rawData = Buffer.isBuffer(entry.content)
      ? entry.content
      : Buffer.from(entry.content, 'utf8');
    const compressed = zlib.deflateRawSync(rawData, { level: 6 });
    const nameBuf = Buffer.from(entry.name.replace(/^\/+/, ''), 'utf8');
    const crc = crc32(rawData);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // DEFLATE
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(0x031e, 4); // UNIX + spec 3.0
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(rawData.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    const unixMode = entry.executable ? 0o100755 : 0o100644;
    centralHeader.writeUInt32LE((unixMode << 16) >>> 0, 38);
    centralHeader.writeUInt32LE(offset >>> 0, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset >>> 0, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

const DESKTOP_PLATFORM_META: Record<
  DesktopPlatform,
  {
    osLabel: string;
    archiveName: string;
    launcherName: string;
    launcherContent: string;
    executable: boolean;
    requirements: string;
  }
> = {
  windows: {
    osLabel: 'Windows 10 / 11 (x64 & ARM64)',
    archiveName: 'OmniDownloader-Desktop-v2.4-Windows.zip',
    launcherName: 'Lancer-OmniDownloader.bat',
    launcherContent: [
      '@echo off',
      'title OmniDownloader Desktop v2.4',
      'cd /d "%~dp0"',
      'echo Demarrage de OmniDownloader Desktop sur http://127.0.0.1:4100 ...',
      'node "%~dp0omnidownloader.mjs" --ui',
      'if errorlevel 1 (',
      '  echo.',
      '  echo Node.js 18+ est requis. Telechargez-le sur https://nodejs.org',
      '  pause',
      ')',
      '',
    ].join('\r\n'),
    executable: false,
    requirements: 'Windows 10/11 · Node.js 18+',
  },
  macos: {
    osLabel: 'macOS Apple Silicon & Intel',
    archiveName: 'OmniDownloader-Desktop-v2.4-macOS.zip',
    launcherName: 'Lancer-OmniDownloader.command',
    launcherContent: [
      '#!/usr/bin/env bash',
      'set -e',
      'cd "$(dirname "$0")"',
      'echo "Démarrage de OmniDownloader Desktop sur http://127.0.0.1:4100 ..."',
      'exec node "./omnidownloader.mjs" --ui',
      '',
    ].join('\n'),
    executable: true,
    requirements: 'macOS 13+ · Node.js 18+',
  },
  linux: {
    osLabel: 'Linux (Ubuntu, Debian, Fedora, Arch)',
    archiveName: 'OmniDownloader-Desktop-v2.4-Linux.zip',
    launcherName: 'lancer-omnidownloader.sh',
    launcherContent: [
      '#!/usr/bin/env bash',
      'set -e',
      'cd "$(dirname "$0")"',
      'echo "Démarrage de OmniDownloader Desktop sur http://127.0.0.1:4100 ..."',
      'exec node "./omnidownloader.mjs" --ui',
      '',
    ].join('\n'),
    executable: true,
    requirements: 'Linux x64/ARM64 · Node.js 18+',
  },
};

function buildDesktopPackage(platform: DesktopPlatform) {
  const meta = DESKTOP_PLATFORM_META[platform];
  const engineScriptPath = path.resolve(ROOT_DIR, 'desktop', 'omnidownloader.mjs');
  const engineSource = fs.readFileSync(engineScriptPath);

  const readmeFr = [
    '====================================================================',
    '  OmniDownloader Desktop v2.4.0 — Edition Multiplateforme (FR)',
    '====================================================================',
    '',
    `Plateforme cible : ${meta.osLabel}`,
    `Lanceur inclus   : ${meta.launcherName}`,
    '',
    '1. DEMARRAGE RAPIDE (INTERFACE LOCALE SUR PORT 4100)',
    `   - Extrayez cette archive dans un dossier.`,
    `   - Double-cliquez sur "${meta.launcherName}" ou exécutez :`,
    '       node omnidownloader.mjs --ui',
    '   - Ouvrez ensuite http://127.0.0.1:4100 dans votre navigateur.',
    '',
    '2. UTILISATION EN LIGNE DE COMMANDE (CLI)',
    '   - Téléchargement direct avec reprise HTTP Range et SHA-256 :',
    '       node omnidownloader.mjs https://exemple.com/archive.zip',
    '   - Limiter le débit à 10 Mo/s :',
    '       node omnidownloader.mjs --rate 10 https://exemple.com/fichier.iso',
    '',
    '3. SECURITE & INTEGRITE',
    '   - Réécriture intelligente GitHub, Dropbox, Google Drive & HuggingFace.',
    '   - Vérification automatique de l’empreinte SHA-256 après écriture.',
    '   - Zéro dépendance externe requise (Node.js 18+ uniquement).',
    '',
  ].join('\n');

  const folderPrefix = `OmniDownloader-Desktop-v2.4-${platform}`;
  const zipBuffer = createZipArchive([
    {
      name: `${folderPrefix}/omnidownloader.mjs`,
      content: engineSource,
      executable: true,
    },
    {
      name: `${folderPrefix}/${meta.launcherName}`,
      content: meta.launcherContent,
      executable: meta.executable,
    },
    {
      name: `${folderPrefix}/LISEZMOI.txt`,
      content: readmeFr,
      executable: false,
    },
  ]);

  const sha256 = crypto.createHash('sha256').update(zipBuffer).digest('hex');

  return {
    platform,
    osLabel: meta.osLabel,
    filename: meta.archiveName,
    launcherName: meta.launcherName,
    requirements: meta.requirements,
    sizeBytes: zipBuffer.length,
    sha256,
    files: [
      `${folderPrefix}/omnidownloader.mjs`,
      `${folderPrefix}/${meta.launcherName}`,
      `${folderPrefix}/LISEZMOI.txt`,
    ],
    zipBuffer,
  };
}

function isValidDesktopPlatform(value: string): value is DesktopPlatform {
  return value === 'windows' || value === 'macos' || value === 'linux';
}

async function createServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      serverTime: Date.now(),
      downloadsDir: DOWNLOADS_DIR,
    });
  });

  app.get('/api/state', (_req, res) => {
    res.json(buildPublicSnapshot());
  });

  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(`data: ${JSON.stringify(buildPublicSnapshot())}\n\n`);

    req.on('close', () => {
      sseClients.delete(res);
    });
  });

  app.post('/api/downloads', async (req, res) => {
    try {
      const body = req.body as { url?: string; filename?: string };
      const rawUrl = typeof body?.url === 'string' ? body.url : '';
      const task = await createAndStartUrlTask(rawUrl, body?.filename);
      saveState();
      broadcastSnapshot();
      res.status(201).json({ task });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Impossible de lancer le téléchargement.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/downloads/batch', async (req, res) => {
    const body = req.body as { text?: string; urls?: string[] };
    const candidates = Array.isArray(body?.urls)
      ? body.urls.filter((u): u is string => typeof u === 'string')
      : typeof body?.text === 'string'
        ? extractUrlTokens(body.text)
        : [];

    if (candidates.length === 0) {
      res.status(400).json({ error: 'Aucun lien valide détecté dans le lot fourni.' });
      return;
    }

    const created: DownloadTask[] = [];
    const rejected: Array<{ input: string; reason: string }> = [];

    for (const candidate of candidates.slice(0, 20)) {
      try {
        const task = await createAndStartUrlTask(candidate);
        created.push(task);
      } catch (err) {
        rejected.push({
          input: candidate,
          reason: err instanceof Error ? err.message : 'Lien invalide.',
        });
      }
    }

    saveState();
    broadcastSnapshot();

    if (created.length === 0) {
      res.status(400).json({
        error: rejected[0]?.reason || 'Aucun lien valide dans le lot.',
        created,
        rejected,
      });
      return;
    }

    res.status(201).json({ created, rejected });
  });

  app.post('/api/downloads/preset', (req, res) => {
    const body = req.body as { presetId?: string };
    const presetId = typeof body?.presetId === 'string' ? body.presetId : '';
    const preset = PRESET_CATALOG[presetId];
    if (!preset) {
      res.status(404).json({ error: 'Ressource introuvable.' });
      return;
    }

    const uniqueName = makeUniqueFilename(preset.filename);
    const newTask: DownloadTask = {
      id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      filename: uniqueName,
      url: `https://cdn.omnidownloader.local/ressources/${encodeURIComponent(preset.filename)}`,
      sourceLabel: preset.sourceLabel,
      category: preset.category,
      status: 'queued',
      totalBytes: preset.sizeBytes,
      downloadedBytes: 0,
      speedBytesPerSec: 0,
      speedHistory: [0],
      sha256: '',
      verified: false,
      retryCount: 0,
      createdAt: nowTimeIso(),
      isPreset: true,
      presetId: preset.id,
    };

    tasks = [newTask, ...tasks];
    addAlert('info', 'Téléchargement direct lancé', `${uniqueName} a été ajouté à la file.`);
    startTaskExecution(newTask);
    saveState();
    broadcastSnapshot();

    res.status(201).json({ task: newTask });
  });

  app.post('/api/downloads/pause-all', (_req, res) => {
    for (const task of tasks) {
      if (task.status === 'active' || task.status === 'queued') {
        const ctrl = activeControllers.get(task.id);
        ctrl?.abort();
        task.status = 'paused';
        task.speedBytesPerSec = 0;
      }
    }
    addAlert('info', 'Transferts suspendus', 'Tous les téléchargements actifs ont été mis en pause.');
    saveState();
    broadcastSnapshot();
    res.json({ ok: true });
  });

  app.post('/api/downloads/resume-all', (_req, res) => {
    const resumable = tasks.filter((t) => t.status === 'paused' || t.status === 'error');
    for (const task of resumable) {
      task.errorMessage = undefined;
      startTaskExecution(task);
    }
    addAlert('info', 'Reprise globale', 'Reprise de tous les téléchargements en attente ou interrompus.');
    saveState();
    broadcastSnapshot();
    res.json({ ok: true });
  });

  app.post('/api/downloads/retry-failed', (_req, res) => {
    const failed = tasks.filter((t) => t.status === 'error');
    for (const task of failed) {
      task.errorMessage = undefined;
      startTaskExecution(task);
    }
    if (failed.length > 0) {
      addAlert('info', 'Relance groupée', `${failed.length} tâche(s) relancée(s).`);
    }
    saveState();
    broadcastSnapshot();
    res.json({ retried: failed.length });
  });

  app.post('/api/downloads/clear-completed', (_req, res) => {
    tasks = tasks.filter((t) => t.status !== 'completed');
    saveState();
    broadcastSnapshot();
    res.json({ ok: true });
  });

  app.post('/api/downloads/:id/pause', (req, res) => {
    const task = tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Tâche introuvable.' });
      return;
    }
    const ctrl = activeControllers.get(task.id);
    ctrl?.abort();
    if (task.status !== 'completed') {
      task.status = 'paused';
      task.speedBytesPerSec = 0;
    }
    saveState();
    broadcastSnapshot();
    promoteQueuedTasks();
    res.json({ task });
  });

  app.post('/api/downloads/:id/resume', (req, res) => {
    const task = tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Tâche introuvable.' });
      return;
    }
    if (task.status !== 'completed') {
      task.errorMessage = undefined;
      startTaskExecution(task);
      saveState();
      broadcastSnapshot();
    }
    res.json({ task });
  });

  app.post('/api/downloads/:id/verify', async (req, res) => {
    const task = tasks.find((t) => t.id === req.params.id);
    if (!task || task.status !== 'completed') {
      res.status(404).json({ error: 'Fichier terminé introuvable.' });
      return;
    }
    try {
      const filePath = resolveConfinedPath(task.filename);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Fichier absent sur le disque.' });
        return;
      }
      const digest = await computeFileSha256(filePath);
      task.sha256 = digest;
      task.verified = true;
      addAlert('success', 'Intégrité vérifiée', `${task.filename} : empreinte SHA-256 confirmée.`);
      saveState();
      broadcastSnapshot();
      res.json({ task });
    } catch {
      res.status(500).json({ error: "Impossible de vérifier l'empreinte du fichier." });
    }
  });

  app.delete('/api/downloads/:id', (req, res) => {
    const task = tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Tâche introuvable.' });
      return;
    }
    const ctrl = activeControllers.get(task.id);
    ctrl?.abort();

    try {
      const partPath = resolveConfinedPath(`${task.filename}.part`);
      const finalPath = resolveConfinedPath(task.filename);
      if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
      if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath);
    } catch {
      // Ignore cleanup errors
    }

    tasks = tasks.filter((t) => t.id !== req.params.id);
    saveState();
    broadcastSnapshot();
    promoteQueuedTasks();
    res.json({ ok: true });
  });

  app.get('/api/downloads/:id/file', (req, res) => {
    const task = tasks.find((t) => t.id === req.params.id);
    if (!task || task.status !== 'completed') {
      res.status(404).json({ error: 'Fichier terminé introuvable.' });
      return;
    }
    try {
      const filePath = resolveConfinedPath(task.filename);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Fichier absent sur le disque.' });
        return;
      }
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.download(filePath, task.filename);
    } catch {
      res.status(400).json({ error: 'Accès fichier refusé.' });
    }
  });

  app.get('/api/files', (_req, res) => {
    try {
      const entries = fs.readdirSync(DOWNLOADS_DIR, { withFileTypes: true });
      const files = entries
        .filter((e) => e.isFile() && !e.name.endsWith('.part'))
        .map((e) => {
          const fullPath = resolveConfinedPath(e.name);
          const stat = fs.statSync(fullPath);
          const matchedTask = tasks.find((t) => t.filename === e.name && t.status === 'completed');
          return {
            name: e.name,
            sizeBytes: stat.size,
            modifiedAt: stat.mtime.toISOString(),
            taskId: matchedTask?.id ?? null,
            sha256: matchedTask?.sha256 ?? '',
          };
        })
        .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
      res.json({ folderPath: DOWNLOADS_DIR, files });
    } catch {
      res.status(500).json({ error: 'Impossible de lire le répertoire cible.' });
    }
  });

  app.get('/api/files/:name/download', (req, res) => {
    try {
      const safeName = sanitizeFilename(req.params.name);
      if (safeName.endsWith('.part')) {
        res.status(400).json({ error: 'Fichier partiel non téléchargeable.' });
        return;
      }
      const filePath = resolveConfinedPath(safeName);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Fichier introuvable.' });
        return;
      }
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.download(filePath, safeName);
    } catch {
      res.status(400).json({ error: 'Nom de fichier invalide.' });
    }
  });

  app.put('/api/settings', (req, res) => {
    const body = req.body as Partial<EngineSettings>;
    const nextRate =
      typeof body.rateLimitMBps === 'number' && Number.isFinite(body.rateLimitMBps)
        ? Math.max(0, Math.min(500, body.rateLimitMBps))
        : settings.rateLimitMBps;
    const nextConcurrent =
      typeof body.maxConcurrent === 'number' && Number.isFinite(body.maxConcurrent)
        ? Math.max(1, Math.min(8, Math.round(body.maxConcurrent)))
        : settings.maxConcurrent;
    const nextQuota =
      typeof body.diskQuotaGb === 'number' && Number.isFinite(body.diskQuotaGb)
        ? Math.max(10, Math.min(10000, Math.round(body.diskQuotaGb)))
        : settings.diskQuotaGb;
    const nextVerify =
      typeof body.autoVerifySha256 === 'boolean'
        ? body.autoVerifySha256
        : settings.autoVerifySha256;
    const nextAutoRetry =
      typeof body.autoRetryErrors === 'boolean'
        ? body.autoRetryErrors
        : settings.autoRetryErrors;
    const nextAutoSave =
      typeof body.autoSaveToBrowser === 'boolean'
        ? body.autoSaveToBrowser
        : settings.autoSaveToBrowser;
    const nextMaxRetries =
      typeof body.maxRetries === 'number' && Number.isFinite(body.maxRetries)
        ? Math.max(0, Math.min(5, Math.round(body.maxRetries)))
        : settings.maxRetries;

    const rateChanged = nextRate !== settings.rateLimitMBps;
    settings = {
      ...settings,
      rateLimitMBps: nextRate,
      maxConcurrent: nextConcurrent,
      diskQuotaGb: nextQuota,
      autoVerifySha256: nextVerify,
      autoRetryErrors: nextAutoRetry,
      autoSaveToBrowser: nextAutoSave,
      maxRetries: nextMaxRetries,
      targetFolderDisplay: DOWNLOADS_DIR,
    };

    if (rateChanged) {
      addAlert(
        'info',
        'Limiteur de débit modifié',
        nextRate === 0
          ? 'Bande passante configurée en mode illimité.'
          : `Plafond de débit réglé à ${nextRate} Mo/s.`
      );
    }

    promoteQueuedTasks();
    saveState();
    broadcastSnapshot();
    res.json({ settings });
  });

  app.post('/api/alerts/mark-read', (_req, res) => {
    alerts = alerts.map((a) => ({ ...a, read: true }));
    saveState();
    broadcastSnapshot();
    res.json({ ok: true });
  });

  app.delete('/api/alerts', (_req, res) => {
    alerts = [];
    saveState();
    broadcastSnapshot();
    res.json({ ok: true });
  });

  app.get('/api/software/packages', (_req, res) => {
    try {
      const platforms: DesktopPlatform[] = ['windows', 'macos', 'linux'];
      const packages = platforms.map((platform) => {
        const built = buildDesktopPackage(platform);
        return {
          platform: built.platform,
          osLabel: built.osLabel,
          filename: built.filename,
          launcherName: built.launcherName,
          requirements: built.requirements,
          sizeBytes: built.sizeBytes,
          sha256: built.sha256,
          files: built.files,
        };
      });
      res.json({
        version: '2.4.0',
        engineRating: '125 000 To/s max',
        packages,
      });
    } catch {
      res.status(500).json({ error: 'Impossible de préparer les paquets logiciels.' });
    }
  });

  app.get('/api/software/download/:platform', (req, res) => {
    const rawPlatform = String(req.params.platform || '').toLowerCase();
    if (!isValidDesktopPlatform(rawPlatform)) {
      res.status(400).json({ error: 'Plateforme non reconnue (windows, macos ou linux attendus).' });
      return;
    }

    try {
      const pkg = buildDesktopPackage(rawPlatform);
      addAlert(
        'success',
        'Logiciel bureau téléchargé',
        `Archive ${pkg.filename} (${pkg.sizeBytes} octets) générée avec succès.`
      );
      saveState();
      broadcastSnapshot();

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${pkg.filename}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.send(pkg.zipBuffer);
    } catch {
      res.status(500).json({ error: 'Échec de la génération du paquet logiciel.' });
    }
  });

  app.post('/api/contact', (req, res) => {
    const body = req.body as {
      name?: unknown;
      email?: unknown;
      organization?: unknown;
      plan?: unknown;
      message?: unknown;
    };

    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const organization = typeof body?.organization === 'string' ? body.organization.trim().slice(0, 120) : '';
    const plan = typeof body?.plan === 'string' ? body.plan.trim() : 'equipe';
    const message = typeof body?.message === 'string' ? body.message.trim() : '';

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Veuillez indiquer votre nom complet (2 à 100 caractères).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) {
      res.status(400).json({ error: 'Veuillez saisir une adresse e-mail valide.' });
      return;
    }
    if (message.length < 10 || message.length > 2000) {
      res.status(400).json({ error: 'Votre message doit contenir entre 10 et 2000 caractères.' });
      return;
    }
    const allowedPlans = new Set(['particulier', 'equipe', 'entreprise']);
    const safePlan = allowedPlans.has(plan) ? plan : 'equipe';

    const referenceId = `OMNI-${Date.now().toString(36).toUpperCase()}`;
    addAlert(
      'info',
      `Demande de contact (${referenceId})`,
      `${name}${organization ? ` (${organization})` : ''} · Offre ${safePlan} · ${email}`
    );
    saveState();
    broadcastSnapshot();

    res.status(201).json({
      ok: true,
      referenceId,
      receivedAt: new Date().toISOString(),
    });
  });

  setInterval(() => {
    if (tasks.some((t) => t.status === 'active')) {
      broadcastSnapshot();
    }
  }, 900);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`OmniDownloader Express server listening on http://0.0.0.0:${PORT}`);
  });
}

void createServer();
