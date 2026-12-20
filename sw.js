const CACHE_NAME = 'crm-local-v1';
const urlsToCache = [
  './',
  './index.html',
  './login.html',
  './register.html',
  './dashboard.html',
  './utilities.html',
  './styles.css',
  './config.js',
  './app.js',
  './utilities.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

// ... (el resto del código de install, activate y fetch se mantiene igual) ...

// Instalación: cachear recursos
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(urlsToCache))
  );
});

// Activación: limpiar cachés antiguas
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

// Interceptar peticiones: servir desde caché si no hay conexión
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Si está en caché, devolverlo
        if (response) {
          return response;
        }
        // Si no, intentar obtenerlo de la red
        return fetch(event.request).then((response) => {
          // Si la respuesta es válida, cachearla
          if (!response || response.status !== 200 || response.type !== 'basic') {
            return response;
          }
          const responseToCache = response.clone();
          caches.open(CACHE_NAME)
            .then((cache) => {
              cache.put(event.request, responseToCache);
            });
          return response;
        });
      })
      .catch(() => {
        // Si falla todo, devolver página offline (opcional)
        return caches.match('./index.html');
      })
  );
});