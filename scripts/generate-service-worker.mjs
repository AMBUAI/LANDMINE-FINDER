import { readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';

const outputPath = fileURLToPath(new URL('../dist/', import.meta.url));
const cacheVersion = 'landmine-finder-v1';

async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? filesIn(path) : [path];
  }));
  return nested.flat();
}

const generatedFiles = await filesIn(outputPath);
const precacheUrls = generatedFiles
  .map((file) => relative(outputPath, file).split(sep).join('/'))
  .filter((file) => file !== 'service-worker.js')
  .map((file) => `./${file}`);

const worker = `/* Generated during npm run build. Do not edit manually. */
const CACHE_NAME = ${JSON.stringify(cacheVersion)};
const APP_SHELL = ${JSON.stringify(precacheUrls, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith('landmine-finder-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key)),
    )),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;

    try {
      const response = await fetch(event.request);
      if (response.ok && new URL(event.request.url).origin === self.location.origin) {
        const cache = await caches.open(CACHE_NAME);
        void cache.put(event.request, response.clone());
      }
      return response;
    } catch {
      if (event.request.mode === 'navigate') {
        return (await caches.match('./index.html')) ?? (await caches.match('./'));
      }
      return new Response('', { status: 504, statusText: 'Offline' });
    }
  })());
});
`;

await writeFile(join(outputPath, 'service-worker.js'), worker, 'utf8');
