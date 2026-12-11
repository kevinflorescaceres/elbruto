# Aviso push: tus peleas han vuelto

## Intención

Las peleas del día vuelven a medianoche (`America/Santiago`) para todos a la vez. Kevin quiere que
la gente que está despierta a esa hora se entere y **entre directo a usar sus peleas**, aunque no
tenga Camorra abierto. El aviso es una notificación del sistema (Web Push), no algo dentro de la página.

## Objetivos

- A medianoche, una notificación «Tus peleas han vuelto» a cada keeper suscrito que **ayer gastó
  alguna pelea** (algún peleón suyo con `lastFightDay` igual al día de juego que acaba de terminar).
- Tocarla abre la portada (o enfoca una pestaña de Camorra si ya hay una).
- Se activa por dispositivo, a petición del jugador, y se puede desactivar.

## No objetivos

- Avisos por peleón (uno por keeper, aunque tenga varios).
- Elegir la hora del aviso.
- Otros avisos push (peleas recibidas, torneos). La tabla y el service worker sirven de base, pero no se construyen.
- Caché offline / PWA completa: el service worker solo atiende `push` y `notificationclick`.

## Anti-objetivos

- Spam: avisar a quien dejó de jugar. Por eso el criterio «ayer gastó alguna»: si deja de jugar, los avisos paran solos.
- Pedir el permiso del navegador sin que el jugador lo haya pedido (al entrar, en un modal...). Solo tras un clic suyo.
- Reglas de juego en el servidor: el criterio usa `lastFightDay` y `gameDay`, que ya existen en `db.ts`; no hay fórmula nueva.

## Restricciones

- Una sola máquina (Kamal en el VPS). El rate limit ya vive en memoria; el temporizador del envío también puede.
- Todo lo que cruza la red se valida con Zod de `packages/shared`, en los dos lados.
- Secretos como `RESEND_API_KEY`: en `.kamal/secrets`, leídos de `~/.config/camorra/`. Sin claves VAPID la
  función se apaga entera (el servidor no programa envíos y la interfaz no ofrece activarla), como Resend o ntfy.
- Alcance real de Web Push: Android aunque Chrome esté cerrado; PC si el navegador está corriendo; iPhone
  solo con Camorra instalada en la pantalla de inicio (iOS 16.4+; ya hay `manifest.webmanifest`).
- Textos al jugador con tildes; comentarios sin ellas.

## Enfoques considerados

- **A. Solo con la pestaña abierta** (`Notification` + temporizador a `nextResetAt`): barato, sin servidor.
  Descartado: no llega a quien no tiene la página abierta, que es justo el objetivo.
- **B. Web Push** (elegido por Kevin): service worker + suscripción guardada en el servidor + envío a medianoche
  con `web-push` y VAPID. Única opción que trae a alguien que no tiene Camorra abierto.
- **C. A primero y B después**: descartado, A no aporta al objetivo.

## Diseño (decidido)

**Activar.** Casilla en `/opciones`: «Avisarme cuando vuelvan mis peleas». Y un botón pequeño «Avísame» junto
a «Por hoy se acabó. Vuelven en…» (`Home.tsx`, `Brute.tsx`, `FinCombate.tsx`), que es cuando el jugador lo quiere.
Al activarlo: registrar el service worker, pedir permiso, `pushManager.subscribe` con la clave pública VAPID y
enviar la suscripción al servidor. El estado de la casilla sale de `pushManager.getSubscription()` (es por
dispositivo), no de las opciones en `localStorage`. Si el navegador no soporta push o el permiso está denegado,
se explica en una línea en vez de mostrar un control que no funciona (en iPhone sin instalar: decir que hay que
añadirla a la pantalla de inicio).

**Servidor.**
- Tabla `PushSubscription`: `endpoint` único, claves `p256dh` y `auth`, `keeperId` (cascade al borrar keeper), `createdAt`.
- Rutas: dar de alta (upsert por `endpoint`, re-ligándolo al keeper de la sesión actual) y dar de baja (por `endpoint`,
  solo si es de ese keeper). La clave pública VAPID se expone al cliente (en una ruta o en una respuesta existente).
- Envío: al arrancar se programa un `setTimeout` hasta `nextReset()`; al dispararse, calcula el día que acaba de
  terminar, busca las suscripciones de keepers con algún peleón con `lastFightDay` = ese día, manda el push y
  reprograma. Respuesta 404/410 del servicio push: borrar la suscripción. Otros errores: log y seguir.
  Si un deploy cae justo a medianoche, el aviso de ese día se pierde: aceptado.
- Contenido: título «Tus peleas han vuelto», cuerpo «Tus peleones tienen sus peleas del día listas», URL `/`.

**Service worker** (`apps/web/public/sw.js` o equivalente servido en la raíz para tener scope `/`): `push` muestra
la notificación con el icono de la app; `notificationclick` enfoca una ventana de Camorra o abre `/`.

**Al desplegar.** Entrada en `novedades.ts`; generar las claves VAPID, guardarlas en `~/.config/camorra/` y
añadirlas a `.kamal/secrets` y a `deploy.yml`; actualizar la ficha de Pantheon (secreto nuevo).

## Decisiones tras la revisión (de Claude, no de Kevin)

- **Resincronizar al cargar.** Si el navegador tiene suscripción y el permiso está concedido, el cliente hace
  el alta (upsert) en silencio una vez por carga de la app. Con esto se cubren:
  - el cambio de keeper en ese dispositivo (entrar en otra cuenta, adoptar, cerrar sesión: el dispositivo
    pasa al keeper actual; un anónimo recién creado no tiene peleones y no recibe nada);
  - las suscripciones que el servidor borró (por cascade, por 404/410 o por un reset de la base).

  No hace falta una ruta de consulta: manda el navegador, y el servidor se pone al día en la siguiente visita.
  Cerrar sesión no da de baja la suscripción.
- **Privacidad.** Se añade un párrafo en «Qué guardamos» de `Legal.tsx`: si activas los avisos, guardamos la
  dirección de avisos de ese navegador, y los avisos pasan por el servicio de push del navegador (Google,
  Mozilla o Apple). Se borra al desactivarlos o al borrar tus datos.

## Lo que queda al constructor

- Nombres de rutas, de variables (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`...) y forma exacta de los esquemas.
- Cómo se calcula «el día que acaba de terminar» (p. ej. `gameDay` de un instante justo antes del reset).
- Si el envío va en lotes o en paralelo limitado (hoy hay pocos jugadores; cualquier cosa razonable vale).
- Cómo probarlo: tests de integración de las rutas y de la selección de destinatarios con `web-push` sustituido;
  el envío real, a mano en local con Chrome.
