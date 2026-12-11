# Aviso push «Tus peleas han vuelto» Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A medianoche (Santiago), una notificación Web Push a cada keeper suscrito que ayer gastó alguna pelea.

**Architecture:** El navegador se suscribe (service worker + `pushManager`) y manda la suscripción al servidor, que la guarda en
`PushSubscription` ligada al keeper de la sesión. Un `setTimeout` en el proceso del servidor se dispara en cada `nextReset()`,
elige destinatarios por `lastFightDay` y envía con `web-push` (VAPID). El cliente resincroniza la suscripción en cada carga.

**Tech Stack:** Fastify 5, Prisma 7 (PostgreSQL), Zod 4 en `packages/shared`, React + Vite, librería `web-push`.

**Spec:** `docs/superpowers/specs/2026-12-07-aviso-peleas-push-design.md`

## Global Constraints

- Sin `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` la función se apaga entera: no se programa el envío y la interfaz no ofrece activarla.
- Todo lo que cruza la red se valida con esquemas Zod de `packages/shared`, en los dos lados.
- Textos al jugador con tildes; comentarios sin ellas.
- Copia fija: título «Tus peleas han vuelto», cuerpo «Tus peleones tienen sus peleas del día listas», URL `/`.
- Casilla: «Avisarme cuando vuelvan mis peleas». Botón: «Avísame».
- El permiso del navegador solo se pide tras un clic del jugador.
- Una notificación por keeper, nunca por peleón. Criterio: algún peleón del keeper con `lastFightDay` = día que acaba de terminar.
- Migración: prefijo de `date -u +%Y%m%d%H%M%S`.
- Commits de una línea, Conventional Commits, en español (como `git log`), sin trailers.
- Antes de tocar `apps/web`, leer `apps/web/CLAUDE.md` (api.ts, rutas, estilos).

## Review Focus

1. Navegador sin `PushManager` / `serviceWorker` (Firefox privado, iPhone sin instalar): la interfaz explica y no rompe → test en Task 3 (`soportePush`).
2. Permiso denegado tras pedirlo: la casilla queda apagada con una línea de explicación, sin suscripción a medias → test en Task 3.
3. El servicio push responde 404/410: se borra la suscripción y el envío sigue con las demás → test en Task 2.
4. Un mismo `endpoint` dado de alta por otro keeper (cambio de cuenta en el dispositivo): queda ligado al último, una sola fila → test en Task 1.
5. El temporizador se dispara unos ms antes de medianoche: no se envía dos veces ni se usa el día equivocado → test en Task 2 (`diaTerminado`).

---

### Task 1: Tabla, esquemas y rutas de suscripción

**Files:**
- Modify: `apps/server/prisma/schema.prisma` (modelo `PushSubscription`, relación en `Keeper`)
- Create: `apps/server/prisma/migrations/<ts>_push_subscription/migration.sql` (con `pnpm --filter @camorra/server exec prisma migrate dev --name push_subscription`)
- Create: `packages/shared/src/push.ts`, export en `packages/shared/src/index.ts`
- Create: `apps/server/src/push.ts`, registrar en `apps/server/src/app.ts` junto a `registerAvisos`
- Test: `apps/server/src/push.test.ts`

**Interfaces:**
- Produces (shared):
  - `pushSubscriptionBody = z.object({ endpoint: z.url().startsWith('https://').max(1000), keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }) })`: es la forma de `PushSubscription.toJSON()`.
  - `pushBajaBody = z.object({ endpoint: z.string().max(1000) })`
  - `pushClaveResponse = z.object({ clave: z.string().nullable() })`
- Produces (rutas):
  - `GET /api/push/clave` devuelve `{ clave: VAPID_PUBLIC_KEY ?? null }`.
  - `POST /api/push/suscripcion`: upsert por `endpoint`, con `keeperId` = keeper actual. Si no hay keeper, lo crea como lo hace `POST /api/brutes`. Si no hay VAPID, responde 404.
  - `POST /api/push/baja`: `deleteMany({ endpoint, keeperId })`. Responde `okResponse`.
- Modelo: `PushSubscription { id String @id @default(cuid()), endpoint String @unique, p256dh String, auth String, keeperId String, keeper Keeper @relation(onDelete: Cascade), createdAt DateTime @default(now()) }` con `@@index([keeperId])`.

- [ ] **Step 1: Write the failing tests** en `push.test.ts`, con `Browser`, `TRUNCATE_ALL` y `buildApp` como en `avisos.test.ts`. Fijar `process.env.VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` en `beforeAll` y restaurarlos en `afterAll`:
  - `clave` devuelve la pública; si se borra la variable, devuelve `{ clave: null }`.
  - el alta guarda una fila con el keeper del navegador; repetirla no duplica (`count === 1`).
  - **(Review Focus 4)** el mismo `endpoint` dado de alta desde un segundo `Browser` queda con el `keeperId` del segundo y `count === 1`.
  - la baja desde otro navegador no borra; desde el dueño, sí.
  - cuerpo inválido (`endpoint: 'http://x'`): 400.
  - borrar el keeper borra la suscripción (cascade).
- [ ] **Step 2:** `pnpm --filter @camorra/server test push`: FAIL (rutas inexistentes).
- [ ] **Step 3:** modelo + migración, esquemas, `registerPush(app: FastifyInstance): void` en `apps/server/src/push.ts`. El keeper se obtiene con `currentKeeperId` (o con el helper que crea keeper si `POST /api/brutes` lo usa).
- [ ] **Step 4:** `pnpm --filter @camorra/server test push`: PASS. `pnpm lint && pnpm typecheck`: limpio.
- [ ] **Step 5: Commit** `feat(server): guardar las suscripciones push de cada guardian`

### Task 2: Envío a medianoche

**Files:**
- Modify: `apps/server/package.json` (añadir `web-push` y `@types/web-push` en dev)
- Modify: `apps/server/src/push.ts`
- Modify: `apps/server/src/index.ts` (arrancar el programador junto a `limpiar`)
- Modify: `config/deploy.yml` (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` en `secret`; `VAPID_SUBJECT: mailto:camorra@florescaceres.cl` en `clear`), `.kamal/secrets` (leer de `~/.config/camorra/vapid-public-key` y `vapid-private-key`, igual que `RESEND_API_KEY`)
- Test: `apps/server/src/push.test.ts`

**Interfaces:**
- Consumes: `PushSubscription` (Task 1); `gameDay`, `nextReset` de `db.ts`.
- Produces:
  - `diaTerminado(ahora: Date): string`, que devuelve `gameDay(new Date(ahora.getTime() - 60 * 60 * 1000))`: el día de juego que acaba de terminar, aunque el temporizador se adelante unos ms o llegue con retraso.
  - `type EnviarPush = (sub: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string) => Promise<void>`, que lanza un error con `statusCode` como `web-push`.
  - `avisarPeleasDeVuelta(ahora: Date, enviar: EnviarPush): Promise<{ enviados: number; borrados: number }>`
  - `programarAvisoPeleas(log: FastifyBaseLogger): void`. Si no hay claves VAPID, no hace nada. Si las hay, configura `webpush.setVapidDetails` y hace un `setTimeout(...).unref()` hasta `nextReset()`. Al dispararse, llama a `avisarPeleasDeVuelta` y reprograma con `nextReset(new Date(Date.now() + 60_000))`, para no dispararse dos veces si se adelantó.
- Payload (JSON): `{ "titulo": "Tus peleas han vuelto", "cuerpo": "Tus peleones tienen sus peleas del día listas", "url": "/" }`.

- [ ] **Step 1: Write the failing tests** (`enviar` es un falso que registra las llamadas):
  - `diaTerminado(new Date('2026-12-08T03:00:00Z'))` (medianoche en Santiago, UTC−3) da `'2026-12-07'`. **(Review Focus 5)** `diaTerminado(new Date('2026-12-08T02:59:59.990Z'))` también da `'2026-12-07'`.
  - Destinatarios:
    - keeper A con un peleón con `lastFightDay = '2026-12-07'` y 2 suscripciones: 2 envíos;
    - keeper B con un peleón de `lastFightDay = '2026-12-05'`: 0;
    - keeper C con dos peleones del día 7 y 1 suscripción: 1 envío (nunca uno por peleón).
  - El payload que recibe `enviar` es exactamente el JSON de arriba.
  - **(Review Focus 3)** Si `enviar` lanza `{ statusCode: 410 }` en una suscripción, esa fila se borra, las demás se envían y el resultado es `{ enviados: n-1, borrados: 1 }`. Con `statusCode: 500` no se borra nada y no lanza.
- [ ] **Step 2:** `pnpm --filter @camorra/server test push`: FAIL.
- [ ] **Step 3:** implementar. Destinatarios en una sola consulta: `pushSubscription.findMany({ where: { keeper: { brutes: { some: { lastFightDay: dia } } } } })`. El envío va en paralelo con `Promise.allSettled`. Los errores distintos de 404/410 van a `log.warn`, sin el endpoint completo (es un identificador del dispositivo).
- [ ] **Step 4:** `pnpm --filter @camorra/server test`: todo PASS. `pnpm lint && pnpm typecheck`.
- [ ] **Step 5: Commit** `feat(server): avisar por push a medianoche cuando vuelven las peleas`

### Task 3: Service worker y cliente push

**Files:**
- Create: `apps/web/public/sw.js` (va a la raíz del build: scope `/`, sin `immutable` porque no está en `/assets`)
- Create: `apps/web/src/push.ts`
- Modify: `apps/web/src/api.ts` (`clavePush`, `suscribirPush`, `bajaPush`, según su patrón `call(schema, ruta, ...)`)
- Test: `apps/web/src/push.test.ts`

**Interfaces:**
- Consumes: esquemas y rutas de Task 1.
- Produces (`apps/web/src/push.ts`):
  - `type EstadoPush = 'sin-soporte' | 'instalar' | 'apagado' | 'denegado' | 'activo'`. `'instalar'` corresponde a iOS fuera de modo standalone, con `navigator.standalone !== true` y UA de iPhone/iPad.
  - `soportePush(): 'sin-soporte' | 'instalar' | 'ok'`
  - `estadoPush(): Promise<EstadoPush>`. Si `clavePush()` da `null`, devuelve `'sin-soporte'`, y la UI no muestra nada en ese caso.
  - `activarPush(): Promise<EstadoPush>`. Registra `/sw.js`, ejecuta `Notification.requestPermission()` y, si responde `granted`, suscribe con `applicationServerKey` (de base64url a `Uint8Array`) y llama a `suscribirPush(sub.toJSON())`. Si el permiso no es `granted`, devuelve `'denegado'` sin suscribir.
  - `desactivarPush(): Promise<void>`. Hace `bajaPush` y después `sub.unsubscribe()`.
  - `resincronizarPush(): Promise<void>`. Una vez por carga, y en silencio: si hay suscripción y el permiso es `granted`, llama a `suscribirPush`. Los errores se ignoran.
- `sw.js`:
  - En `push`, hace `showNotification(titulo, { body: cuerpo, icon: '/icon-192.png', data: { url } })`.
  - En `notificationclick`, cierra la notificación y enfoca una ventana del mismo origen (navegando a `url`) o, si no hay ninguna, abre `url`.

- [ ] **Step 1: Write the failing tests** (vitest, con `navigator`, `Notification` y la api mockeados):
  - **(Review Focus 1)** sin `PushManager` en `window`: `soportePush() === 'sin-soporte'`. Con UA de iPhone, sin standalone: `'instalar'`.
  - **(Review Focus 2)** si `requestPermission` resuelve `'denied'`, `activarPush()` da `'denegado'` y no se llama ni a `subscribe` ni a `suscribirPush`.
  - Con `'granted'`, `suscribirPush` recibe `sub.toJSON()`.
  - `resincronizarPush()` con permiso `'default'` no llama a `suscribirPush`. Con `'granted'` y una suscripción existente, la llama una sola vez aunque se invoque dos veces.
- [ ] **Step 2:** `pnpm vitest run apps/web/src/push.test.ts`: FAIL.
- [ ] **Step 3:** implementar `push.ts`, `sw.js` y los métodos de `api.ts`.
- [ ] **Step 4:** el test pasa; `pnpm lint && pnpm typecheck`.
- [ ] **Step 5: Commit** `feat(web): service worker y suscripcion a los avisos push`

### Task 4: Interfaz, privacidad y novedades

**Files:**
- Create: `apps/web/src/AvisarPeleas.tsx`, con dos variantes: `<AvisarPeleas modo="casilla" />` y `<AvisarPeleas modo="boton" />`
- Modify: `apps/web/src/pages/Opciones.tsx` (casilla), `apps/web/src/pages/Home.tsx:131`, `apps/web/src/pages/Brute.tsx:~325`, `apps/web/src/FinCombate.tsx:176` (botón junto a «Por hoy se acabó»)
- Modify: el componente `Pagina`, que llama a `resincronizarPush()` una vez por carga, junto al montaje de los avisos
- Modify: `apps/web/src/pages/Legal.tsx` (párrafo en «Qué guardamos»), `apps/web/src/novedades.ts` (entrada del día del despliegue)
- Modify: `e2e/` solo si algún test existente rompe

**Interfaces:**
- Consumes: `estadoPush`, `activarPush`, `desactivarPush`, `resincronizarPush` (Task 3).

- [ ] **Step 1:** `AvisarPeleas`:
  - **Casilla:** «Avisarme cuando vuelvan mis peleas», marcada si el estado es `'activo'`. Con `'denegado'`: «Tu navegador tiene bloqueados los avisos de Camorra; puedes permitirlos en los ajustes del sitio.» Con `'instalar'`: «En iPhone, añade Camorra a la pantalla de inicio para recibir avisos.» Con `'sin-soporte'`: no se pinta.
  - **Botón:** solo con `'apagado'`. Muestra «Avísame»; tras activarlo, «Te avisaremos a medianoche.»
- [ ] **Step 2:** el párrafo de `Legal.tsx`, con este texto exacto: «Si activas los avisos de peleas, guardamos la dirección de avisos de ese navegador. Los avisos pasan por el servicio de notificaciones de tu navegador (Google, Mozilla o Apple). Se borra al desactivarlos o al borrar tus datos.»
- [ ] **Step 3:** la entrada de novedades, que explique el aviso y dónde activarlo (Opciones o el botón «Avísame»).
- [ ] **Step 4:** verificación manual con `pnpm dev`, con claves VAPID locales en `.env`, generadas con `pnpm --filter @camorra/server exec web-push generate-vapid-keys`:
  - activar desde Opciones;
  - forzar el envío desde la consola del servidor llamando a `avisarPeleasDeVuelta` con un `ahora` cuyo día terminado coincida con un peleón propio;
  - comprobar que la notificación aparece en Chrome y que al tocarla se abre `/`.
- [ ] **Step 5:** `pnpm test && pnpm lint && pnpm typecheck && pnpm e2e`: todo en verde.
- [ ] **Step 6: Commit** `feat(web): activar el aviso de peleas desde opciones y al quedarse sin peleas`

## Fuera de este plan (al desplegar, con la skill `desplegar`)

- Generar las claves VAPID de producción y guardarlas en `~/.config/camorra/vapid-public-key` y `vapid-private-key`.
- Actualizar la ficha de Pantheon con el secreto nuevo (skill `pantheon-app-sheet`).
