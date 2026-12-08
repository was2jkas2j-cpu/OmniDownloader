#!/usr/bin/env node
/**
 * OmniDownloader Desktop v2.4 (Edition Multiplateforme Windows / macOS / Linux)
 * Logiciel autonome sans dépendance externe (Node.js 18+) :
 * - Résolution intelligente (GitHub, Dropbox, Google Drive, HuggingFace, URL sans https://)
 * - Reprise automatique via HTTP Range (.part)
 * - Contrôle de débit et vérification d'empreinte SHA-256
 * - Interface locale optionnelle sur http://127.0.0.1:4100
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline/promises';

const VERSION = '2.4.0';
const DEFAULT_OUT_DIR = path.resolve(process.cwd(), 'OmniDownloads');

function normalizeUrl(raw) {
  let cleaned = String(raw || '').trim().replace(/^[<"']+|[>"',;]+$/g, '');
  if (!cleaned) return '';
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cleaned) && /^[\w.-]+\.[a-zA-Z]{2,}/.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }
  return cleaned;
}

function scoreGitHubAsset(name, size = 0) {
  const lower = name.toLowerCase();
  let score = 0;
  if (
    /\.(sha256|sha512|sha1|md5|sig|asc|minisig|pem|crt|txt|json|yml|yaml|xml|blockmap|sbom|spdx)$/i.test(lower) ||
    /(checksum|sha256sum|sha512sum|shasum|attestation|manifest)/i.test(lower)
  ) {
    score -= 1000;
  }
  if (/debug|symbols|\.pdb$|\.dsym/i.test(lower)) score -= 200;
  if (/\.zip$/i.test(lower)) score += 70;
  else if (/\.(tar\.gz|tgz)$/i.test(lower)) score += 65;
  else if (/\.(tar\.xz|tar\.zst|7z)$/i.test(lower)) score += 55;
  else if (/\.(exe|msi|dmg|pkg|appimage|deb|rpm|apk)$/i.test(lower)) score += 50;
  if (/(x86_64|amd64|x64|universal|all)/i.test(lower)) score += 15;
  if (size > 1024) score += 10;
  return score;
}

function pickBestAsset(assets) {
  if (!assets || !assets.length) return null;
  return [...assets].sort(
    (a, b) => scoreGitHubAsset(b.name, b.size || 0) - scoreGitHubAsset(a.name, a.size || 0)
  )[0];
}

async function smartRewrite(inputUrl) {
  const parsed = new URL(inputUrl);
  const host = parsed.hostname.toLowerCase();
  const parts = parsed.pathname.split('/').filter(Boolean);

  if (host === 'github.com' && parts.length >= 5 && (parts[2] === 'blob' || parts[2] === 'raw')) {
    const [owner, repo, , branch, ...rest] = parts;
    return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${rest.join('/')}`;
  }

  if (
    host === 'github.com' &&
    parts.length >= 4 &&
    ((parts[2] === 'releases' && (parts[3] === 'download' || (parts[3] === 'latest' && parts[4] === 'download'))) ||
      parts[2] === 'archive')
  ) {
    return parsed.toString();
  }

  if (host === 'github.com' && parts.length >= 2 && (parts.length === 2 || parts[2] === 'releases')) {
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, '');
    const requestedTag =
      parts[2] === 'releases' && parts[3] === 'tag' && parts[4]
        ? decodeURIComponent(parts.slice(4).join('/'))
        : null;

    try {
      const apiUrl = requestedTag
        ? `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/tags/${encodeURIComponent(requestedTag)}`
        : `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest`;
      let apiRes = await fetch(apiUrl, {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': `OmniDownloader-Desktop/${VERSION}` },
        signal: AbortSignal.timeout(5000),
      });
      let release = apiRes.ok ? await apiRes.json() : null;
      if (!release && !requestedTag && apiRes.status === 404) {
        const listRes = await fetch(
          `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases?per_page=1`,
          {
            headers: { Accept: 'application/vnd.github+json', 'User-Agent': `OmniDownloader-Desktop/${VERSION}` },
            signal: AbortSignal.timeout(5000),
          }
        );
        if (listRes.ok) {
          const list = await listRes.json();
          if (Array.isArray(list) && list.length > 0) release = list[0];
        }
      }
      if (release) {
        const best = pickBestAsset(release.assets);
        if (best?.browser_download_url) return best.browser_download_url;
        if (release.zipball_url) return release.zipball_url;
      }
    } catch {
      // Fallback to tag/branch archive below
    }

    if (requestedTag) {
      return `https://codeload.github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/zip/refs/tags/${encodeURIComponent(requestedTag)}`;
    }
    return `https://codeload.github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/zip/refs/heads/main`;
  }

  if (host.endsWith('dropbox.com')) {
    parsed.searchParams.set('dl', '1');
    return parsed.toString();
  }
  if (host === 'drive.google.com') {
    const m = parsed.pathname.match(/\/file\/d\/([^/]+)/);
    const id = parsed.searchParams.get('id') || m?.[1];
    if (id) {
      return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`;
    }
  }
  if (host === 'huggingface.co' && parts.includes('blob')) {
    return `https://huggingface.co${parsed.pathname.replace('/blob/', '/resolve/')}${parsed.search}`;
  }
  return parsed.toString();
}

function safeName(name) {
  return path.basename(name || 'fichier.bin').replace(/[^a-zA-Z0-9._-]/g, '_') || 'fichier.bin';
}

function parseDispositionName(header) {
  if (!header) return null;
  const m = header.match(/filename\*=UTF-8''([^;]+)|filename="([^"]+)"|filename=([^;\s]+)/i);
  const raw = m?.[1] ? decodeURIComponent(m[1]) : m?.[2] || m?.[3];
  return raw ? safeName(raw.trim().replace(/^["']|["']$/g, '')) : null;
}

async function downloadFile(rawUrl, outDir = DEFAULT_OUT_DIR, rateMBps = 0) {
  fs.mkdirSync(outDir, { recursive: true });
  const normalized = normalizeUrl(rawUrl);
  const targetUrl = await smartRewrite(normalized);
  const parsed = new URL(targetUrl);

  const initialName = safeName(decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || `${parsed.hostname}.bin`));
  const partPath = path.join(outDir, `${initialName}.part`);
  const existing = fs.existsSync(partPath) ? fs.statSync(partPath).size : 0;

  const headers = { 'User-Agent': `OmniDownloader-Desktop/${VERSION}` };
  if (existing > 0) headers['Range'] = `bytes=${existing}-`;

  let res = await fetch(targetUrl, { headers, redirect: 'follow' });
  if (res.status === 404 && targetUrl.includes('codeload.github.com') && targetUrl.endsWith('/zip/refs/heads/main')) {
    res = await fetch(targetUrl.replace(/\/zip\/refs\/heads\/main$/, '/zip/refs/heads/master'), {
      headers,
      redirect: 'follow',
    });
  }
  if (!res.ok && res.status !== 206) {
    throw new Error(`HTTP ${res.status} pour ${targetUrl}`);
  }
  if (!res.body) throw new Error('Réponse sans flux.');

  const isPartial = res.status === 206;
  const headerName = !isPartial ? parseDispositionName(res.headers.get('content-disposition')) : null;
  const finalName = headerName || initialName;
  const finalPath = path.join(outDir, finalName);
  const activePart = path.join(outDir, `${finalName}.part`);

  const total = Number.parseInt(res.headers.get('content-length') || '0', 10) + (isPartial ? existing : 0);
  let downloaded = isPartial ? existing : 0;
  const ws = fs.createWriteStream(activePart, { flags: isPartial ? 'a' : 'w' });
  const reader = res.body.getReader();

  console.log(`\n[OmniDownloader Desktop v${VERSION}] Démarrage : ${finalName}`);
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const buf = Buffer.from(value);
    ws.write(buf);
    downloaded += buf.length;
    if (rateMBps > 0) {
      const wait = Math.round((buf.length / (rateMBps * 1024 * 1024)) * 1000);
      if (wait > 5) await new Promise((r) => setTimeout(r, Math.min(wait, 1000)));
    }
    if (total > 0) {
      const pct = Math.min(100, Math.round((downloaded / total) * 100));
      process.stdout.write(`\r  Progression : ${pct}% (${(downloaded / 1048576).toFixed(2)} Mo)   `);
    }
  }
  await new Promise((r) => ws.end(r));
  fs.renameSync(activePart, finalPath);

  const hash = crypto.createHash('sha256');
  await new Promise((resolve, reject) => {
    const rs = fs.createReadStream(finalPath);
    rs.on('data', (c) => hash.update(c));
    rs.on('end', resolve);
    rs.on('error', reject);
  });
  const sha256 = hash.digest('hex');
  console.log(`\n  Terminé : ${finalPath}\n  SHA-256 : ${sha256}`);
  return { finalPath, sha256, bytes: downloaded };
}

function startDesktopServer(port = 4100) {
  const server = http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>OmniDownloader Desktop v${VERSION}</title>
<style>body{font-family:system-ui,sans-serif;background:#0b1326;color:#f1f5f9;margin:0;padding:40px}main{max-width:720px;margin:auto;background:#131b2e;border:1px solid #192237;border-radius:16px;padding:28px}input{width:100%;padding:12px;border-radius:10px;border:1px solid #222b42;background:#0b1326;color:#fff;margin:12px 0}button{background:#3b82f6;color:#fff;border:0;padding:12px 20px;border-radius:10px;font-weight:600;cursor:pointer}</style></head>
<body><main><h1>OmniDownloader Desktop v${VERSION}</h1><p>Moteur local actif. Dossier cible : <code>${DEFAULT_OUT_DIR}</code></p>
<form onsubmit="event.preventDefault();fetch('/dl',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:document.getElementById('u').value})}).then(r=>r.json()).then(d=>{document.getElementById('out').textContent=JSON.stringify(d,null,2)})">
<input id="u" placeholder="https://..." required><button type="submit">Télécharger sur le poste</button></form><pre id="out"></pre></main></body></html>`);
      return;
    }
    if (req.method === 'POST' && req.url === '/dl') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', async () => {
        try {
          const { url } = JSON.parse(body || '{}');
          const result = await downloadFile(url);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, ...result }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }
    res.writeHead(404);
    res.end('Introuvable');
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Console locale OmniDownloader Desktop ouverte sur http://127.0.0.1:${port}`);
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--ui')) {
    startDesktopServer(4100);
    return;
  }
  if (args.length > 0) {
    for (const arg of args) {
      if (!arg.startsWith('--')) {
        await downloadFile(arg);
      }
    }
    return;
  }

  console.log(`=== OmniDownloader Desktop v${VERSION} ===`);
  console.log(`Dossier de destination : ${DEFAULT_OUT_DIR}`);
  console.log('Astuce : lancez avec "--ui" pour ouvrir l’interface locale http://127.0.0.1:4100\n');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const url = await rl.question('Collez une URL à télécharger (ou Entrée pour ouvrir la console locale) : ');
    if (!url.trim()) {
      rl.close();
      startDesktopServer(4100);
      return;
    }
    await downloadFile(url);
  } finally {
    rl.close();
  }
}

void main();
