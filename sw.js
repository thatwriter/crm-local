const CACHE_NAME = 'crm-local';
const REPO = '/crm-local';

// Recursos críticos que deben cachearse en la instalación
const STATIC_ASSETS = [
  `${REPO}/`,
  `${REPO}/index.html`,
  `${REPO}/login.html`,
  `${REPO}/register.html`,
  `${REPO}/dashboard.html`,
  `${REPO}/utilities.html`,
  `${REPO}/styles.css`,
  `${REPO}/config.js`,
  `${REPO}/app.js`,
  `${REPO}/utilities.js`,
  `${REPO}/manifest.json`,
  `${REPO}/icon-192.png`,
  `${REPO}/icon-512.png`
];

// 1. INSTALACIÓN: cachear todos los recursos estáticos
self.addEventListener('install', (event) => {
  console.log('[SW] Instalando...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Cacheando recursos estáticos');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('[SW] Instalación completada, forzando activación');
        return self.skipWaiting();
      })
      .catch((err) => {
        console.error('[SW] Error cacheando:', err);
      })
  );
});

// 2. ACTIVACIÓN: limpiar cachés viejas
self.addEventListener('activate', (event) => {
  console.log('[SW] Activando...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => {
            console.log('[SW] Eliminando caché vieja:', name);
            return caches.delete(name);
          })
      );
    }).then(() => {
      console.log('[SW] Activación completada');
      return self.clients.claim();
    })
  );
});

// 3. FETCH: estrategia mixta según tipo de recurso
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Solo interceptar peticiones del mismo origen (no APIs externas como Supabase)
  if (url.origin !== self.location.origin) return;

  // Solo interceptar rutas del repo
  if (!url.pathname.startsWith(REPO)) return;

  // Estrategia: Network First para HTML, Cache First para assets
  if (event.request.destination === 'document') {
    // HTML: intenta red, si falla usa caché
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
          return response;
        })
        .catch(() => {
          return caches.match(event.request).then((cached) => {
            return cached || caches.match(`${REPO}/index.html`);
          });
        })
    );
  } else {
    // CSS, JS, imágenes: cache first
    event.respondWith(
      caches.match(event.request).then((cached) => {
        return cached || fetch(event.request).then((response) => {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
          return response;
        });
      })
    );
  }
});