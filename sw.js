// ================================================
// KLIKOO Store — Service Worker v6
// PWA Cache + Firebase Push Notifications
// ================================================
// ✅ Remplacer FIREBASE_CONFIG par ta vraie config
// ================================================

importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-messaging-compat.js');

// ⬇️ Même config que dans notifications.js
const FIREBASE_CONFIG = {
  apiKey:            "REMPLACER_API_KEY",
  authDomain:        "REMPLACER.firebaseapp.com",
  projectId:         "REMPLACER_PROJECT_ID",
  storageBucket:     "REMPLACER.appspot.com",
  messagingSenderId: "REMPLACER_SENDER_ID",
  appId:             "REMPLACER_APP_ID"
};

firebase.initializeApp(FIREBASE_CONFIG);
const messaging = firebase.messaging();

// ================================================
// PWA CACHE
// ================================================
const CACHE_NAME = 'klikoo-v6';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/manifest.json',
  '/icon-192x192.png',
  '/icon-512x512.png',
  '/icon-maskable-512x512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(c => c.addAll(STATIC_ASSETS.map(u => new Request(u, { mode: 'no-cors' }))))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  // Firebase & CDN : network only
  if (url.hostname.includes('firebase') || url.hostname.includes('gstatic') || url.hostname.includes('googleapis')) return;

  // Cloudinary images : network first, cache fallback
  if (url.hostname.includes('cloudinary') || url.hostname.includes('res.cloudinary')) {
    e.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        fetch(e.request.clone())
          .then(r => { if (r && r.status === 200) cache.put(e.request, r.clone()); return r; })
          .catch(() => cache.match(e.request))
      )
    );
    return;
  }

  // Pages & assets : cache first
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request.clone())
        .then(r => {
          if (!r || r.status !== 200 || r.type === 'opaque') return r;
          caches.open(CACHE_NAME).then(c => c.put(e.request, r.clone()));
          return r;
        })
        .catch(() =>
          e.request.destination === 'document'
            ? caches.match('/index.html')
            : undefined
        );
    })
  );
});

// ================================================
// PUSH NOTIFICATIONS — Reçu en arrière-plan
// ================================================
messaging.onBackgroundMessage(payload => {
  const { title, body, image } = payload.notification || {};
  const data = payload.data || {};

  const options = {
    body:   body  || 'Découvrez nos offres du jour !',
    icon:   '/icon-192x192.png',
    badge:  '/icon-96x96.png',
    image:  image || '/icon-512x512.png',
    vibrate:[200, 100, 200, 100, 200],
    requireInteraction: true,
    data: { url: data.url || 'https://klikoo.ma/' },
    actions: [
      { action: 'open',  title: data.actionLabel || '🛍️ Voir maintenant' },
      { action: 'close', title: 'Plus tard' }
    ]
  };

  return self.registration.showNotification(title || '🛍️ KLIKOO Store', options);
});

// ================================================
// PUSH EVENT — Fallback si Firebase ne l'intercepte pas
// ================================================
self.addEventListener('push', e => {
  if (!e.data) return;
  try {
    const data = e.data.json();
    const title = data.title || '🛍️ KLIKOO Store';
    const options = {
      body:   data.body || 'Offre du jour !',
      icon:   data.icon || '/icon-192x192.png',
      badge:  '/icon-96x96.png',
      image:  data.image || '',
      vibrate:[200, 100, 200],
      data:   { url: data.url || 'https://klikoo.ma/' },
      actions:[{ action: 'open', title: '🛍️ Voir' }, { action: 'close', title: 'Fermer' }]
    };
    e.waitUntil(self.registration.showNotification(title, options));
  } catch(err) {
    e.waitUntil(self.registration.showNotification('🛍️ KLIKOO Store', { body: 'Nouvelle offre !' }));
  }
});

// ================================================
// CLIC SUR LA NOTIFICATION
// ================================================
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action === 'close') return;
  const url = e.notification.data?.url || 'https://klikoo.ma/';
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if (c.url === url && 'focus' in c) return c.focus();
      }
      return clients.openWindow(url);
    })
  );
});
