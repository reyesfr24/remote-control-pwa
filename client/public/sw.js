const CACHE = 'mando-pc-v2';

async function download(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(path, { cache: 'no-cache', signal: controller.signal });
    const type = response.headers.get('content-type') || '';
    const expected = path === '/' ? 'text/html' : path.endsWith('.css') ? 'text/css' : path.endsWith('.webp') ? 'image/webp' : 'javascript';
    if (!response.ok || !type.includes(expected)) throw new Error('Respuesta inesperada');
    // Incluye la descarga del cuerpo en el límite de tiempo.
    await response.clone().arrayBuffer();
    return response;
  } finally {
    clearTimeout(timer);
  }
}

async function asset(path, requireCache = false) {
  const cache = await caches.open(CACHE).catch(() => null);
  const hit = await cache?.match(path).catch(() => null);
  if (hit) return hit;
  const response = await download(path);
  if (requireCache) await cache.put(path, response.clone());
  else if (cache) await cache.put(path, response.clone()).catch(() => {});
  return response;
}

// Solo sustituir la página de inicio cuando sus módulos y estilos estén disponibles.
async function savePage(page) {
  const html = await page.clone().text();
  const paths = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map(m => m[1]);
  if (!paths.some(path => path.endsWith('.js'))) return;
  await Promise.all(paths.map(path => asset(path, true)));
  const cache = await caches.open(CACHE);
  await cache.put('/', page);
}

self.addEventListener('install', event => {
  event.waitUntil(download('/').then(savePage).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([caches.delete('mando-pc-v1'), self.clients.claim()]));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate' && url.pathname === '/' && !url.search) {
    const page = download('/');
    event.waitUntil(page.then(res => savePage(res.clone())).catch(() => {}));
    event.respondWith(page.catch(async () => (await caches.match('/', { cacheName: CACHE })) || Response.error()));
  } else if (url.pathname.startsWith('/assets/') && /\.(js|css|webp)$/.test(url.pathname)) {
    event.respondWith(asset(url.pathname).catch(() => Response.error()));
  }
});
