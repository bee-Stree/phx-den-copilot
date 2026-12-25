import { createHash } from 'node:crypto';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

function collectFiles(dir: string, rootDir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      out.push(...collectFiles(full, rootDir));
    } else if (entry !== 'sw.js') {
      const rel = relative(rootDir, full).replace(/\\/g, '/');
      out.push(`./${rel}`);
    }
  }
  return out;
}

/**
 * Generates a production Service Worker (dist/sw.js) that precaches EVERY emitted
 * HTML, CSS, JS, JSON, SVG, and PNG file on first load for 100% offline highway use.
 */
function offlinePwaPrecachePlugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'offline-pwa-precache',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const assets = ['./', ...collectFiles(outDir, outDir)].sort();
      const versionHash = createHash('sha256')
        .update(assets.join('|'))
        .digest('hex')
        .slice(0, 10);
      const cacheName = `phx-den-copilot-${versionHash}`;

      const swSource = `// Auto-generated offline-first Service Worker for PHX -> DEN Co-Pilot
const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_URLS = ${JSON.stringify(assets, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first (with 2.5s timeout) for HTML navigations so fresh deploys appear
  // immediately on Wi-Fi while dead zones fall back to precached index.html instantly.
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2500);
        try {
          const fresh = await fetch(req, { cache: 'no-cache', signal: controller.signal });
          clearTimeout(timer);
          if (fresh.status === 200 && fresh.type === 'basic') {
            const copy = fresh.clone();
            caches.open(CACHE_NAME).then((c) => c.put('./index.html', copy));
            return fresh;
          }
        } catch {
          clearTimeout(timer);
        }
        const cached = await caches.match('./index.html', { ignoreSearch: true });
        return cached || fetch(req);
      })()
    );
    return;
  }

  // Cache-first for all immutable content-hashed static assets (JS, CSS, SVG, PNG, manifest)
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
`;
      writeFileSync(join(outDir, 'sw.js'), swSource, 'utf8');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), offlinePwaPrecachePlugin()],
});
