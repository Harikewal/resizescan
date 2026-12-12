const CACHE_NAME = 'resizescan-v31';
const ASSETS = [
  '/',
  '/static/css/styles.css?v=15',
  '/static/js/site.js?v=2',
  '/static/js/chatbot.js?v=5',
  '/static/js/image-engine.js?v=2',
  '/static/js/pdf-engine.js',
  '/static/js/vendor/pdf-lib.min.js',
  '/static/js/merge-pdf-ui.js?v=1',
  '/static/js/perspective-crop.js',
  '/static/js/joiner-ui.js?v=1',
  '/static/js/qr-gen.js?v=2',
  '/static/js/pricing.js?v=2',
  '/static/js/tool-configs.js',
  '/static/js/tool-ui.js',
  '/static/js/image-to-pdf-ui.js',
  '/static/js/scanner-ui.js',
  '/static/js/age-calc.js',
  '/static/js/resume-maker.js',
  '/static/js/typing-test.js',
  '/static/js/rent-receipt.js',
  '/static/js/invoice-maker.js',
  '/static/icons/icon.svg?v=3',
  '/static/icons/icon-192.png?v=1',
  '/static/icons/apple-touch-icon.png?v=1'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network-first strategy: always serve latest content when online, fallback to cache offline
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || event.request.url.includes('/api/')) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
