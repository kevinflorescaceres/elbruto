// Service worker de Camorra: solo los avisos push («Tus peleas han vuelto»).
// Sin cache offline. Vive en la raiz para tener scope "/".
// Toma el control en cuanto se instala: sin esto, la pestana abierta no queda
// controlada y `navigate` falla al tocar el aviso.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  const datos = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(datos.titulo || 'Camorra', {
      body: datos.cuerpo || '',
      icon: '/icon-192.png',
      data: { url: datos.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ventanas) => {
      const propia = ventanas.find((v) => new URL(v.url).origin === self.location.origin);
      if (propia) return propia.focus().then((v) => v.navigate(url).catch(() => v));
      return self.clients.openWindow(url);
    }),
  );
});
