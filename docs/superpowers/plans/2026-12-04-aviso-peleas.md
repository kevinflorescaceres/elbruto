# Aviso de peleas recibidas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Al entrar, un popup con las peleas 1v1 que otros jugadores iniciaron contra tus luchadores
mientras no estabas (con «No volver a mostrar» y opción en `/opciones`), y el historial 1v1 dice si
atacaste o defendiste.

**Architecture:** El servidor guarda en `Keeper.peleasVistasHasta` hasta dónde viste y expone
`GET /api/avisos/peleas` y `POST /api/avisos/peleas/vistas` en un módulo nuevo `avisos.ts`. La web
monta `AvisoPeleasModal` en `Pagina` antes que `NovedadesModal`, en fila. La opción
`peleasAlEntrar` vive en `localStorage`, junto a `novedadesAlEntrar`.

**Tech Stack:** Fastify 5, Prisma 7 (PostgreSQL), Zod 4 (`@camorra/shared`), React + react-router, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-04-aviso-peleas-design.md`

**Worktree:** `~/code/elbruto-aviso-peleas`, rama `feat/aviso-peleas` (sale de `feat/opciones` en `2fa8e52`). Ya tiene el `.env`.

## Global Constraints

- **Textos al jugador en español con tildes.** Los comentarios del código van sin tildes.
- **El servidor no tiene reglas de juego.** Aquí solo hay consultas, nada pasa por `packages/engine`.
- **Todo lo que cruza la red se valida con Zod** de `packages/shared`, en los dos lados.
- **Migración:** el prefijo del nombre sale de `date -u +%Y%m%d%H%M%S`.
- **Un GET nunca crea un guardián.** Se usa `currentKeeperId`, nunca `requireKeeperId`, en las dos rutas nuevas.
- **Commits:** una línea `type(scope): resumen` en español, sin tildes (como el `git log`), sin cuerpo ni trailers.
  - El spec y el plan no se commitean.
  - No se hace push.
- **Primera vez (`peleasVistasHasta` null):** solo cuentan las peleas de los últimos 7 días.
- **El popup muestra como mucho 5 peleas**, más «y N más».

## Review Focus

1. **Atacante sin guardián** (`bruteA.keeperId` null, por ejemplo un bot o un luchador huérfano).
   La pelea **sí** debe salir. El filtro «atacante no es mío» no puede usar un `NOT keeperId = yo`
   que con NULL descarte la fila. Test en la Task 2.
2. **Una pelea que llega con el popup abierto** no debe darse por vista: `vistas` usa el `hasta`
   del GET, no `now()`. Test en la Task 2 («no retrocede y respeta hasta»).
3. **Un valor viejo de opciones guardado** (`{"novedadesAlEntrar":false}`) no debe resetearse al
   añadir `peleasAlEntrar`. Test en la Task 3.
4. **Si falla la red al pedir el aviso**, las novedades no deben quedarse bloqueadas: el aviso
   termina y la cola sigue. Se cubre en la implementación de la Task 4 (rama `catch`) y en la e2e de la Task 5.
5. **Los e2e existentes** (`flujo.spec.ts`, `duos.spec.ts`, `cuenta.spec.ts`) tienen jugadores
   atacados por otros. El popup podría tapar un clic. Se verifica en la Task 5 y, si pasa, se
   cierra el popup en esas specs.

---

### Task 1: El historial 1v1 dice si atacó o defendió

**Files:**
- Modify: `packages/shared/src/api.ts:163-168` (`fightSummarySchema`)
- Modify: `apps/server/src/routes.ts:315-323` (map de `GET /api/brutes/:slug/fights`)
- Modify: `apps/web/src/pages/Brute.tsx:~349-357` (`ul.historial`)
- Modify: `apps/web/src/styles.css` (junto a `.historial-rival`, ~línea 881)
- Test: `apps/server/src/api.test.ts` (nuevo `it` cerca de la línea 301)

**Interfaces:**
- Produces: `fightSummarySchema` con un campo nuevo, `atacaste: z.boolean()`.

- [ ] **Step 1: Test que falla** en `api.test.ts`, `it('el historial dice quien ataco')`:
  - `mine` y `theirs` se crean con `newFighter`;
  - `mine` ataca a `theirs` con `POST /api/brutes/${mine.slug}/fights`;
  - en el historial de `mine`, `fights[0].atacaste` es `true`;
  - en el historial de `theirs`, `fights[0].atacaste` es `false`.
- [ ] **Step 2:** `pnpm vitest run apps/server/src/api.test.ts -t "quien ataco"`. Esperado: FAIL (`atacaste` es undefined).
- [ ] **Step 3:** añadir `atacaste: z.boolean()` a `fightSummarySchema`. En la ruta: `atacaste: fight.bruteAId === row.id`.
- [ ] **Step 4:** en `Brute.tsx`, dentro del `<Link>` y tras `historial-rival`, añadir
  `<span className="historial-rol apagado">{fight.atacaste ? 'Atacó' : 'Defendió'}</span>`.
  - CSS: `.historial-rol`, con letra un punto menor que el rival. Que no compita con `Resultado`.
  - En móvil puede ir debajo del rival.
- [ ] **Step 5:** `pnpm vitest run apps/server/src/api.test.ts` y `pnpm typecheck`. Esperado: PASS.
- [ ] **Step 6:** commit `feat: el historial dice si el luchador ataco o defendio`.

### Task 2: Servidor: peleas recibidas sin ver

**Files:**
- Modify: `apps/server/prisma/schema.prisma` (en `Keeper`: `peleasVistasHasta DateTime?`, con su `///` doc)
- Create: `apps/server/prisma/migrations/<date -u>_peleas_vistas/migration.sql`
- Modify: `packages/shared/src/api.ts` (schemas nuevos, tras `fightListSchema`)
- Create: `apps/server/src/avisos.ts`
- Modify: `apps/server/src/app.ts:~161` (`registerAvisos(app)`)
- Test: `apps/server/src/avisos.test.ts` (patrón de `api.test.ts`: `Browser`, `unique` y `TRUNCATE_ALL` de `testing.ts`)

**Interfaces:**
- Produces (en `@camorra/shared`):
  ```ts
  peleaRecibidaSchema = z.object({
    id: z.string(), createdAt: z.string(),
    mio: z.object({ name: z.string(), slug: z.string() }),
    rival: z.object({ name: z.string(), slug: z.string(), level: z.number().int() }),
    gane: z.boolean(),
  })
  avisoPeleasSchema = z.object({
    peleas: z.array(peleaRecibidaSchema),   // max 5, mas reciente primero
    total: z.number().int().nonnegative(),  // todas las sin ver
    hasta: z.string().nullable(),           // createdAt de la mas reciente; null si no hay
  })
  peleasVistasBody = z.object({ hasta: z.iso.datetime() })
  type AvisoPeleas = z.infer<typeof avisoPeleasSchema>
  ```
- Produces (servidor):
  - `registerAvisos(app: FastifyInstance): void`
  - `AVISO_MAX = 5`
  - `VENTANA_PRIMERA_VEZ_MS = 7 * 24 * 60 * 60 * 1000`
  - `GET /api/avisos/peleas` → 200 `AvisoPeleas`
  - `POST /api/avisos/peleas/vistas` → 204

- [ ] **Step 1: Migración.**
  - Crear `migration.sql` con `ALTER TABLE "Keeper" ADD COLUMN "peleasVistasHasta" TIMESTAMP(3);`.
  - Aplicarla con `pnpm db:deploy && pnpm db:test:prepare`.
  - Regenerar el cliente con `pnpm --filter @camorra/server exec prisma generate`.
- [ ] **Step 2: Tests que fallan** en `avisos.test.ts`, todos por API con `Browser`. Las fechas se fuerzan con `prisma.fight.update({ data: { createdAt } })`.
  - `sin cookie: lista vacia y no crea guardian`: `{peleas:[], total:0, hasta:null}` y `prisma.keeper.count()` igual a 0.
  - `solo las peleas donde me atacaron`:
    - A ataca a B y B ataca a A (luchadores de navegadores distintos).
    - El aviso de B trae 1 pelea, con `mio.slug` = el de B, `rival.slug` = el de A y `gane` = `winnerId === B`.
  - `no cuenta peleas entre luchadores propios`: se fuerza con `prisma.fight.update`, poniendo el `bruteAId` de un segundo luchador del mismo guardián. Esperado: 0.
  - `cuenta la pelea si el atacante no tiene guardian` (Review Focus 1): se pone `keeperId: null` al atacante. Esperado: 1.
  - `primera vez: solo los ultimos 7 dias`: una pelea con `createdAt` de hace 8 días no sale y otra de hace 1 día sí.
  - `vistas: corta, no retrocede y respeta hasta` (Review Focus 2):
    - Con 2 peleas, se llama a `POST vistas` con el `hasta` de la más reciente y el aviso queda vacío.
    - Una pelea nueva hace que salga 1.
    - Un `POST vistas` con un `hasta` más antiguo no hace volver nada.
  - `limite de 5 y total`: con 7 peleas recibidas, `peleas.length` es 5 y `total` es 7.
  - `vistas sin cookie`: 204 y no crea guardián.
  - `vistas con body malo`: 400.
- [ ] **Step 3:** `pnpm vitest run apps/server/src/avisos.test.ts`. Esperado: FAIL (404).
- [ ] **Step 4: Implementar `avisos.ts`.**
  - El filtro de peleas (cuidado con los NULL, Review Focus 1):
    ```ts
    where: {
      createdAt: { gt: desde },
      bruteB: { keeperId },
      bruteA: { OR: [{ keeperId: null }, { keeperId: { not: keeperId } }] },
    }
    ```
  - Donde `desde = keeper.peleasVistasHasta ?? new Date(Date.now() - VENTANA_PRIMERA_VEZ_MS)`.
  - Se usan `count` y `findMany` con `take: AVISO_MAX`, `orderBy: { createdAt: 'desc' }` e `include: { bruteA: true, bruteB: true }`.
  - `vistas` hace un `updateMany`, para que «no retrocede» sea atómico:
    `where: { id, OR: [{ peleasVistasHasta: null }, { peleasVistasHasta: { lt: hasta } }] }`.
  - Los errores de Zod siguen el patrón de las otras rutas (las 400 salen del manejador de `app.ts`).
- [ ] **Step 5:** `pnpm vitest run apps/server` y `pnpm typecheck`. Esperado: PASS.
- [ ] **Step 6:** commit `feat(server): peleas recibidas sin ver y marcarlas vistas`.

### Task 3: Opción `peleasAlEntrar`

**Files:**
- Modify: `apps/web/src/opciones.ts`
- Modify: `apps/web/src/pages/Opciones.tsx`
- Test: `apps/web/src/opciones.test.ts`

**Interfaces:**
- Produces: `Opciones { novedadesAlEntrar: boolean; peleasAlEntrar: boolean }`, con los dos por defecto en `true`.

- [ ] **Step 1: Tests que fallan:**
  - Los `toEqual` existentes pasan a incluir `peleasAlEntrar: true`.
  - Nuevo `it('un valor guardado antes de peleasAlEntrar se conserva')`:
    `leerOpciones(memoria('{"novedadesAlEntrar":false}'))` devuelve `{ novedadesAlEntrar: false, peleasAlEntrar: true }`.
- [ ] **Step 2:** `pnpm vitest run apps/web/src/opciones.test.ts`. Esperado: FAIL.
- [ ] **Step 3:** el esquema pasa a `z.object({ novedadesAlEntrar: z.boolean().default(true), peleasAlEntrar: z.boolean().default(true) })`. Se actualizan la interfaz y `OPCIONES_POR_DEFECTO`.
- [ ] **Step 4:** en `Opciones.tsx`, un segundo `label.opcion` con el mismo patrón:
  - título **«Avisarme de las peleas que tuve mientras no estaba»**;
  - texto: «Si otros jugadores atacaron a tus luchadores, te lo contamos en una ventana al entrar.»
- [ ] **Step 5:** `pnpm vitest run apps/web` y `pnpm typecheck`. Esperado: PASS.
- [ ] **Step 6:** commit `feat(web): opcion para el aviso de peleas al entrar`.

### Task 4: `AvisoPeleasModal` y la cola en `Pagina`

**Files:**
- Modify: `apps/web/src/api.ts` (en `api`)
- Create: `apps/web/src/AvisoPeleasModal.tsx`
- Modify: `apps/web/src/ui.tsx:~170-195` (`Pagina`)
- Modify: `apps/web/src/pages/Fight.tsx` y `apps/web/src/pages/Novedades.tsx`, donde se pasa `sinNovedades`
- Modify: `apps/web/src/styles.css`

**Interfaces:**
- Consumes: `avisoPeleasSchema` y `peleasVistasBody` (Task 2), y `leerOpciones`/`guardarOpciones` con `peleasAlEntrar` (Task 3).
- Produces:
  - `api.avisoPeleas: () => Promise<AvisoPeleas>`, contra `'/avisos/peleas'`.
  - `api.marcarPeleasVistas: (hasta: string) => Promise<void>`, que hace un POST a `'/avisos/peleas/vistas'`.
    - Si `call` exige un esquema, se acepta la respuesta vacía del 204 como hagan otras llamadas sin cuerpo en `api.ts`.
  - `AvisoPeleasModal({ alTerminar }: { alTerminar: () => void })`
  - `avisoPeleasTerminado(): boolean`
  - El prop de `Pagina` se renombra de `sinNovedades` a `sinAvisos`, y apaga los dos popups.

- [ ] **Step 1: Implementar `AvisoPeleasModal.tsx`** con el patrón de `NovedadesModal.tsx`: `<dialog>`, `showModal`, foco al `h2` con `tabIndex={-1}` y `scrollTop = 0`.
  - **Flag de módulo `terminado`.** Es lo que devuelve `avisoPeleasTerminado()`. Se pone a true cuando:
    - la opción está apagada (sin pedir nada al servidor);
    - la respuesta trae 0 peleas;
    - la petición falla (Review Focus 4);
    - el diálogo se cierra.

    En los cuatro casos se llama a `alTerminar()`.
  - **Contenido:**
    - `h2` «Mientras no estabas»;
    - subtítulo apagado: «Otros jugadores atacaron a tus luchadores.»;
    - `ul.historial` con una fila por pelea, enlazada a `/fight/:id` y con `onClick={cerrar}`:
      - `<Resultado gano={p.gane} />` (se exporta de donde viva, si hace falta);
      - el texto «{mio.name} contra {rival.name} (nivel {rival.level})»;
      - `<time>` con `cuando(createdAt)`.
    - si `total > peleas.length`: «Y {total - peleas.length} más.» Cuando todas las filas son del
      mismo `mio.slug`, enlaza a `/b/:slug` con el texto «Ver su historial».
    - pie con:
      - `label.opcion`, con el checkbox «No volver a mostrar» (estado local);
      - el texto «También puedes cambiarlo en <Link to="/opciones">Opciones</Link>.»;
      - el botón principal «Entendido».
  - **`onClose`:**
    1. `api.marcarPeleasVistas(hasta).catch(() => {})`;
    2. si el checkbox está marcado, `guardarOpciones({ ...leerOpciones(), peleasAlEntrar: false })`;
    3. `terminado = true`;
    4. `alTerminar()`.
- [ ] **Step 2: Cola en `Pagina`.**
  - `const [avisoListo, setAvisoListo] = useState(avisoPeleasTerminado)`.
  - Si `sinAvisos !== true && !avisoListo`, se renderiza `<AvisoPeleasModal alTerminar={() => setAvisoListo(true)} />`.
  - Si `sinAvisos !== true && avisoListo`, se renderiza el `<NovedadesModal alCerrar={repintar} />` actual.
  - Renombrar `sinNovedades` a `sinAvisos` en el tipo, en su comentario y en los llamadores (`grep -rn sinNovedades apps/web/src`).
- [ ] **Step 3: Estilos.**
  - Se reutiliza lo de `.novedades-modal`, generalizado en la clase `aviso-modal` aplicada a los dos diálogos.
  - Las reglas compartidas no se duplican.
  - `.historial` dentro del modal debe verse bien a 360 px.
- [ ] **Step 4:** `pnpm typecheck`, `pnpm lint` y `pnpm vitest run apps/web`. Esperado: PASS.
- [ ] **Step 5: Prueba manual** con `pnpm dev`, con dos perfiles de navegador A y B:
  - B ataca a un luchador de A.
  - Al recargar A sale el popup; al cerrarlo, las novedades si hay. Al recargar otra vez no sale nada.
  - Si se marca el checkbox, no vuelve a salir; desde `/opciones` se reactiva.
  - Con el teclado: Tab recorre el modal, Escape cierra y el foco no se pierde.
- [ ] **Step 6:** commit `feat(web): aviso de las peleas recibidas al entrar`.

### Task 5: e2e

**Files:**
- Create: `e2e/aviso-peleas.spec.ts` (como `duos.spec.ts`: guardianes y luchadores directos a la base con `prisma`, cookie con `contexto.addCookies`)
- Modify: las specs existentes, solo si el popup tapa algún paso (Review Focus 5)

- [ ] **Step 1: Test `al entrar salen las peleas recibidas, y despues las novedades`.**
  - Hay dos guardianes, el A con un luchador.
  - Se crea un `Fight` en la base con `bruteB` = el luchador de A, con `log`/snapshots copiados del modo en que lo haga otra spec. Si eso es frágil, se lanza el combate por la API con la cookie del otro guardián.
  - Al abrir `/` con A se ve el diálogo «Mientras no estabas» con el nombre del rival.
  - Se pulsa «Entendido» y se ve el diálogo «Novedades» (el almacén está vacío, así que hay novedades sin ver).
  - Al recargar no sale «Mientras no estabas».
- [ ] **Step 2: Test `No volver a mostrar lo apaga y /opciones lo reactiva`.**
  - Se marca el checkbox y se cierra.
  - Una pelea nueva no saca el popup al recargar.
  - En `/opciones` aparece el checkbox «Avisarme de las peleas…» desmarcado. Al marcarlo y recargar, sale el popup.
- [ ] **Step 3:** `pnpm e2e`. Esperado: todas las specs pasan.
  - Si una spec vieja falla porque el popup tapa algo, se cierra en esa spec con un helper en `e2e/setup.ts`.
  - No se apaga el popup con una variable de entorno.
- [ ] **Step 4:** `pnpm test`, `pnpm lint` y `pnpm typecheck`. Esperado: PASS.
- [ ] **Step 5:** commit `test(e2e): aviso de peleas recibidas`.
