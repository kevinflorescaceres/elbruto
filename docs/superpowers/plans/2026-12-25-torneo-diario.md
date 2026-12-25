# Torneo diario: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** un torneo diario por eliminación directa: inscripción hoy, una ronda por hora mañana, final a las 21:00 y aviso push en cada ronda.

**Architecture:** el motor sortea y juega el cuadro entero con una semilla. El servidor lo guarda a medianoche con la hora de cada pelea (`visibleDesde`) y no entrega nada antes. Un temporizador en el proceso resuelve a medianoche y avisa en cada ronda.

**Tech Stack:** TypeScript, Fastify, Prisma/PostgreSQL, Zod, React, vitest, Playwright, web-push.

**Spec:** `docs/superpowers/specs/2026-12-25-torneo-diario-design.md`

## Global Constraints

- Worktree `../elbruto-torneos`, rama `feat/torneos`. **No commitear ni pushear**: Kevin lo pide aparte. Cada tarea acaba con sus tests en verde.
- PR 1 = tareas 1 a 7. PR 2 = tarea 8. Se despliegan juntos.
- Mínimo 4 inscritos; hasta 2 peleones por persona; sin bots; cualquier nivel; final a las 21:00 de Chile; una ronda por hora.
- Las peleas del torneo no tocan XP, victorias, rachas, peleas del día ni competencia. `ENGINE_VERSION` sigue en 9.
- Nada con `visibleDesde` futuro sale del servidor: ni ganador, ni id, ni cruces de rondas posteriores.
- `packages/engine`: sin dependencias, `Math.random` ni `Date`. Las reglas van ahí, no en el servidor.
- Textos del jugador: español de Chile, con tildes, frases cortas, sin lemas. Comentarios del código sin tildes.
- Migraciones con prefijo de `date -u +%Y%m%d%H%M%S`.
- Antes de la tarea 3: `corepack pnpm install` en el worktree, y base propia por `TEST_DATABASE_URL` (`camorra_e2e_torneos`) para no chocar con otras sesiones. Si el rol no puede crearla, usar `camorra_test` y decirlo.

## Review Focus

- La página abierta cuando llega la hora de una ronda: se actualiza sola, sin recargar (tarea 6).
- Inscribirse con la página abierta desde antes de medianoche: no entra en el día equivocado; 409 y se recarga (tarea 3).
- Dos pestañas inscribiendo a la vez: nunca más de 2 peleones por persona (tarea 3).
- Un peleón borrado o renombrado por el admin a mitad de torneo: el cuadro sigue entero, y sale el nombre nuevo, no el viejo (tarea 3).
- Mirar después de medianoche quién ganó anoche: el cuadro ya es otro, pero el campeón y su final siguen a la vista (tareas 3 y 6).

## Archivos

| Archivo | Para qué |
| --- | --- |
| `packages/engine/src/torneo.ts` (+ test) | Reglas: rondas, sorteo, jugar el cuadro, nombres de ronda |
| `packages/shared/src/torneo.ts` | Esquemas de la red |
| `apps/server/src/torneo.ts` (+ test) | Resolver, leer, inscribir, rutas |
| `apps/server/src/relojTorneo.ts` (+ test) | Temporizador y avisos de ronda |
| `apps/web/src/pages/Torneo.tsx`, `pages/TorneoPelea.tsx` | Página y repetición |
| `apps/web/src/torneo.ts` (+ test), `Copa.tsx`, `TorneoPortada.tsx` | Textos puros, la copa, la línea de la portada |
| `e2e/torneo.spec.ts` | El flujo en el navegador |

---

### Task 1: Reglas del cuadro en el motor

**Files:** Create `packages/engine/src/torneo.ts`, `torneo.test.ts`. Modify `packages/engine/src/index.ts` (exportarlo).

**Interfaces — Produces:**

```ts
export const TORNEO_MINIMO = 4;
export const TORNEO_POR_PERSONA = 2;
export const TORNEO_HORA_FINAL = 21;
export interface Inscrito { id: string; dueno: string; brute: Brute }
export interface PeleaTorneo {
  ronda: number;          // desde 1
  puesto: number;         // desde 0; el ganador va al puesto floor(puesto / 2) de la siguiente
  a: Inscrito;
  b: Inscrito | null;     // null: pase directo, solo en la ronda 1
  gana: 'A' | 'B';
  seed: number | null;    // null en el pase directo
  result: FightResult | null;
}
export function rondasDe(inscritos: number): number;             // 0 si < TORNEO_MINIMO
export function jugarTorneo(inscritos: readonly Inscrito[], seed: number): PeleaTorneo[];
export function nombreDeRonda(ronda: number, rondas: number): string;
```

- [ ] **Step 1: tests que fallan.** Inscritos creados con `createBrute`, subidos con `growTo`:
  - `rondasDe`: 3→0, 4→2, 5→3, 8→3, 9→4, 16→4, 17→5, 64→6, 65→7.
  - `nombreDeRonda` con 5 rondas: 1→`'Ronda 1'`, 2→`'Octavos'`, 3→`'Cuartos'`, 4→`'Semifinales'`, 5→`'Final'`.
  - Para cada n de 4 a 65 y tres semillas: todos salen una vez en la ronda 1; hay `2^(rondas-r)` peleas en la ronda r; `b === null` solo en la ronda 1; cada pelea de la ronda r+1 enfrenta a los ganadores de los puestos `2p` y `2p+1`; nadie se enfrenta a sí mismo.
  - Con dueños de dos peleones, los dos nunca se cruzan antes de la final (n de 4 a 33).
  - Con 6 inscritos de niveles 1 a 6, en cada mitad pasa directo el de menor nivel de esa mitad.
  - Misma semilla y mismos inscritos en otro orden de entrada: mismo cuadro. Otra semilla: otro.
- [ ] **Step 2:** `pnpm --filter @camorra/engine exec vitest run src/torneo.test.ts` → FAIL (no existe el módulo).
- [ ] **Step 3: implementar.** `mulberry32(seed)`. Algoritmo del sorteo, que la firma no determina:
  1. Ordenar por `id` y barajar con el rng (Fisher-Yates).
  2. Repartir en dos mitades: los peleones de un mismo dueño alternan de mitad, empezando por la que tenga menos gente (empate: rng). Primero los dueños con varios y luego los sueltos, siempre a la mitad con menos. Quedan a uno de diferencia como mucho.
  3. En cada mitad (`2^(rondas-1)` plazas), pasan directo los `plazas - gente` de menor nivel (empate: el orden barajado). El resto se empareja en el orden barajado.
  4. Barajar las peleas de cada mitad y numerar puestos: primera mitad y luego la segunda.

  La semilla de cada pelea sale de ese mismo rng (`randInt(rng, 0, 2 ** 31 - 2)`), y pelean con `simulate`.
- [ ] **Step 4:** el mismo comando → PASS.

### Task 2: Tablas y esquemas

**Files:** Modify `apps/server/prisma/schema.prisma`; migración `<fecha>_torneo`; Create `packages/shared/src/torneo.ts`; Modify `packages/shared/src/index.ts`, `packages/shared/src/api.ts`, `apps/server/src/testing.ts` y `e2e/setup.ts` (añadir `"Torneo"` al TRUNCATE).

**Produces — tablas:**

```prisma
model TorneoInscripcion {
  /// El dia en que se juega, "YYYY-MM-DD", no en el que se inscribio.
  dia       String
  bruteId   String
  brute     Brute    @relation(fields: [bruteId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())
  @@id([dia, bruteId])
  @@index([bruteId])
}

/// Un dia ya resuelto. Es tambien el cerrojo de quien lo resuelve.
model Torneo {
  dia            String        @id
  seed           Int
  /// Cero: falto gente y ese dia no hubo.
  rondas         Int
  rondasAvisadas Int           @default(0)
  createdAt      DateTime      @default(now())
  peleas         TorneoPelea[]
}

/// Se guarda entera a medianoche: nada de aqui se ensena antes de `visibleDesde`.
model TorneoPelea {
  id            String   @id @default(cuid())
  dia           String
  torneo        Torneo   @relation(fields: [dia], references: [dia], onDelete: Cascade)
  ronda         Int
  puesto        Int
  esFinal       Boolean  @default(false)
  bruteAId      String?
  bruteA        Brute?   @relation("torneoA", fields: [bruteAId], references: [id], onDelete: SetNull)
  bruteBId      String?
  bruteB        Brute?   @relation("torneoB", fields: [bruteBId], references: [id], onDelete: SetNull)
  snapshotA     Json
  /// Nulo: pase directo.
  snapshotB     Json?
  /// "A" o "B".
  gana          String
  seed          Int?
  engineVersion Int
  log           Json?
  visibleDesde  DateTime
  @@unique([dia, ronda, puesto])
  @@index([esFinal, visibleDesde])
  @@index([bruteAId])
  @@index([bruteBId])
}
```

**Produces — `packages/shared/src/torneo.ts`** (con sus tipos: `Torneo`, `TorneoCruce`, `TorneoLuchador`, `TorneoReplay`, `TorneoInscripcionBody`):

```ts
torneoLuchadorSchema = { name, slug, level, appearance }
torneoCruceSchema = {
  ronda, puesto: enteros; empieza: string;      // ISO
  id: string | null;                            // null: aun no se juega, o pase directo
  directo: boolean;
  a, b: torneoLuchadorSchema | null;            // null: por definir
  gana: 'A' | 'B' | null;
}
torneoSchema = {
  hoy: null | { dia, rondas, cruces: torneoCruceSchema[], proximaRonda: string | null },
  manana: { dia, cierraA, minimo, porPersona, inscritos: torneoLuchadorSchema[] },
  mios: (torneoLuchadorSchema & { inscrito: boolean })[],
  campeon: (torneoLuchadorSchema & { peleaId: string }) | null,
}
torneoInscripcionBody = { slug: string min 1, dia: /^\d{4}-\d{2}-\d{2}$/ }
torneoReplaySchema = fightReplaySchema.extend({ dia: string, ronda: int, rondas: int })
```

En `api.ts`: `bruteProfileSchema` gana `copa: z.boolean().default(false)` y `copas: z.number().int().nonnegative().nullable().default(null)`; `filaTramoSchema` gana `copa: z.boolean().default(false)`.

- [ ] **Step 1:** editar el schema, con las relaciones inversas en `Brute`, y generar la migración. **Step 2:** aplicarla a la base de pruebas (`pnpm db:test:prepare`) → «All migrations have been successfully applied». **Step 3:** esquemas de `shared`; `pnpm -r --silent typecheck` → solo fallan los sitios que construyen `BruteProfile` (`db.ts`, `DevCombate.tsx`): añadir `copa: false, copas: null`. **Step 4:** typecheck limpio.

### Task 3: Resolver, leer e inscribir

**Files:** Create `apps/server/src/torneo.ts`, `torneo.test.ts`. Modify `apps/server/src/app.ts` (junto a `registerDuos`).

**Interfaces — Consumes:** tareas 1 y 2; de `db.ts`: `gameDay`, `diaSiguiente`, `limitesDelDia`, `nextReset`, `toEngineBrute`, `snapshotToProfile`, `asJson`; `loadOwnBrute` y `HttpError` de `routes.ts`.

**Produces:**

```ts
export const inicioDeRonda = (dia: string, ronda: number, rondas: number): Date; // limitesDelDia(dia).hasta - (24 - TORNEO_HORA_FINAL) h - (rondas - ronda) h
export async function cerrarTorneos(ahora?: Date): Promise<void>;
export async function leerTorneo(ahora: Date, keeperId: string | null): Promise<Torneo>;
export async function peleaVisible(id: string, ahora?: Date): Promise<PeleaVisible | null>; // null tambien si es pase directo
export async function campeonActual(ahora?: Date): Promise<{ bruteId: string; peleaId: string } | null>;
export async function copasDe(bruteId: string, ahora?: Date): Promise<number>;
export function registerTorneo(app: FastifyInstance): void;
```

`PeleaVisible` es la fila de Prisma con `torneo: { rondas }`. Rutas: `GET /api/torneo`, `POST /api/torneo/inscripcion`, `POST /api/torneo/inscripcion/quitar` (las dos devuelven `Torneo`), `GET /api/torneo/peleas/:id`.

- [ ] **Step 1: tests que fallan**, con la forma de `podios.test.ts` y días fijos (`2026-07-15`):
  - `inicioDeRonda('2026-07-15', 3, 3)` → 21:00 de Santiago; ronda 1 de 3 → 19:00.
  - 4 inscritos: `cerrarTorneos` crea 1 `Torneo` con 2 rondas y 3 peleas, con sus `visibleDesde` a las 20:00 y 21:00 y `esFinal` solo en la última.
  - 3 inscritos: `Torneo` con 0 rondas, y las 3 inscripciones pasan a `diaSiguiente(dia)`. Con tres días sin que nadie entre, acaban en mañana, no en un día pasado.
  - Dos `cerrarTorneos` a la vez: un torneo y sus peleas una sola vez.
  - Un peleón con mejora pendiente entra igual. Tras resolver, subirlo de nivel no cambia su copia.
  - No cambian `wins`, `losses`, `xp`, `racha`, `fightsToday`, ni hay filas en `Fight`.
  - `leerTorneo` a las 19:59:59 con rondas a las 20:00 y 21:00: cruces de la ronda 1 con `a` y `b`, `id` y `gana` null; final con todo null. A las 20:00: ronda 1 con `id` y `gana`, final con `a` y `b`, sin `gana`. A las 21:00: todo. `proximaRonda`: 20:00, 21:00, null.
  - `GET /api/torneo/peleas/:id` antes de su hora → 404 con el mismo cuerpo que un id inventado; después → pasa `torneoReplaySchema`.
  - Peleón borrado: su cruce sigue, con el nombre de la copia. Renombrado: sale el nombre actual, en el cuadro y en la repetición.
  - Inscribir: uno ajeno → 403; el tercero de la misma persona → 409; dos a la vez teniendo ya uno → queda en 2; repetir la misma inscripción → 200 sin duplicar; `dia` que ya no es mañana → 409 «El día cambió. Inscríbete otra vez.»; sin cookie → 403.
  - `campeonActual` a las 20:59 es el de ayer, y a las 21:00 el de hoy. Un día sin torneo conserva el anterior. `copasDe` no cuenta la final de hoy antes de las 21:00.
- [ ] **Step 2:** `pnpm --filter @camorra/server exec vitest run src/torneo.test.ts` → FAIL.
- [ ] **Step 3: implementar.** `cerrarTorneos`: el menor `dia` con inscripciones, `<= gameDay(ahora)` y sin fila en `Torneo`; simular **fuera** de la transacción; dentro, `createMany` de `Torneo` con `skipDuplicates` como cerrojo (si `count === 0`, salir) y luego peleas o traspaso; repetir hasta que no quede ninguno. Las cuatro rutas lo llaman primero. Si falla, se registra y la lectura sigue. Inscribir va en una transacción que bloquea la fila del `Keeper` con `FOR UPDATE` antes de contar. Las horas del cuadro salen siempre de `visibleDesde`, no se recalculan.
- [ ] **Step 4:** el mismo comando → PASS.

### Task 4: La copa y las vistas previas

**Files:** Modify `apps/server/src/db.ts` (`rowToProfile` acepta `copa?: boolean`, `copas?: number`), `routes.ts` (ficha y rivales), `rankings.ts` (`aFila`), `recomendadas.ts`, `ogImagen.ts`, `web.ts`. Test: `torneo.test.ts`, `web.test.ts`.

**Interfaces — Consumes:** `campeonActual`, `copasDe`, `peleaVisible`.

- [ ] **Step 1: tests que fallan.** La ficha del campeón trae `copa: true, copas: 1`, y la de otro `false, 0`; también en `/api/rankings` y en los rivales de la arena. `/og/torneo/<id>.png` y el HTML de `/torneo/pelea/<id>`: antes de su hora, 404 y sin los nombres en el cuerpo; después, 200, y la descripción no dice quién ganó.
- [ ] **Step 2:** correrlos → FAIL. **Step 3:** implementar. La imagen, como la de `/og/fight`. En `RUTAS`: `[/^\/torneo$/, 'Torneo']` y `[/^\/torneo\/pelea\/[\w-]+$/, 'TorneoPelea']`; `web.test.ts` seguirá pidiendo las `<Route>` hasta la tarea 6. **Step 4:** PASS, salvo ese cruce de rutas.

### Task 5: Reloj de medianoche

**Files:** Create `apps/server/src/relojTorneo.ts`, `relojTorneo.test.ts`. Modify `apps/server/src/index.ts`.

**Produces:**

```ts
export async function proximoToque(ahora: Date): Promise<Date>; // la proxima ronda de hoy o la proxima medianoche, lo que llegue antes
export function programarTorneo(log: FastifyBaseLogger): void;
```

- [ ] **Step 1: test:** `proximoToque` sin torneo → `nextReset(ahora)`; con rondas a las 20:00 y 21:00: a las 19:00 → 20:00; a las 20:00:00 → 21:00; a las 21:30 → medianoche.
- [ ] **Step 2:** FAIL. **Step 3:** `programarTorneo` hace una vuelta al arrancar: `cerrarTorneos`, y un `setTimeout(...).unref()` hasta `proximoToque` más un segundo, por si el temporizador se adelanta. Si una vuelta falla, se registra y se reintenta al minuto. **Step 4:** PASS.

### Task 6: Las páginas

**Files:** Create `apps/web/src/pages/Torneo.tsx`, `pages/TorneoPelea.tsx`, `torneo.ts`, `torneo.test.ts`, `Copa.tsx`. Modify `api.ts`, `hooks.ts`, `main.tsx` (con `paginaAparte`), `ui.tsx` (menú, tras Competencia, y su comentario), `styles.css`, `FilaRanking.tsx`, `TarjetaRival.tsx`, `pages/Brute.tsx:788`, `combate.ts`.

**Interfaces — Produces:** `api.torneo()`, `api.inscribirTorneo(slug, dia)`, `api.quitarTorneo(slug, dia)`, `api.torneoPelea(id)`; `useTorneo()` con `queryKey: ['torneo']`; `<Copa compacta? />`; y en `torneo.ts`:

```ts
export function rondaInicial(hoy: NonNullable<Torneo['hoy']>): number;   // la ultima jugada; si ninguna, la 1
export function proximoCruceMio(t: Torneo): TorneoCruce | null;          // sin jugar y con un peleon mio
export function esperaDeTorneo(t: Torneo, ahora: number): number;        // ms hasta la proxima ronda o el cierre, mas 1 s
```

- [ ] **Step 1:** leer `apps/web/CLAUDE.md`, `DESIGN.md` y `.claude/rules/arte.md`. Dirección visual con `/impeccable --target apps/web/src/pages/Torneo.tsx`, sobre las solapas de madera y la tiza.
- [ ] **Step 2: tests** de las tres funciones, con un torneo de 3 rondas y pase directo. **Step 3:** FAIL. **Step 4:** implementarlas → PASS.
- [ ] **Step 5: `Torneo.tsx`.** Orden: torneo de hoy (cuenta atrás a `proximaRonda`), campeón vigente con enlace a su final, el de mañana. Móvil: solapas por ronda, elegida en `?ronda=`. Desde 900 px, el cuadro completo. Sin torneo: «Hoy no hay torneo. Hacen falta 4 peleones.» Un cruce por jugar dice «Por definir», y el pase directo, «Pasa directo». El botón de un tercer peleón va apagado, con «Van 2 por persona» a la vista. Un 409 recarga y enseña el mensaje. `useTorneo` vuelve a pedir tras `esperaDeTorneo`. Estados de carga, error con «Reintentar» y sin peleón (`CrearAqui`).
- [ ] **Step 6: `TorneoPelea.tsx`**, con el esquema de `VistaDuo`: ronda en la cabecera, `volver` a `/torneo`, y modal del final sin experiencia ni revancha y con «Ver el cuadro». Los tipos de `combate.ts` aceptan `TorneoReplay` por ser un `FightReplay`.
- [ ] **Step 7: `Copa.tsx`**, dibujo propio en SVG, con la forma de `Cinta` (`solo-lector`: «Tiene la copa del torneo»), puesta donde ya va `<Cinta>`. En la ficha, además, «Copas: N» si hay alguna.
- [ ] **Step 8:** `pnpm check` → verde, con el cruce de `RUTAS`.

### Task 7: Portada, reglas y e2e

**Files:** Create `apps/web/src/TorneoPortada.tsx`, `e2e/torneo.spec.ts`. Modify `pages/Home.tsx` (encima de `PortadaDiaria`), `pages/ComoSeJuega.tsx`, `novedades.ts`, `novedadesVista.ts`, `plan.md`, `CLAUDE.md` (Estado), `docs/CONTEXTO-DISENO.md`.

- [ ] **Step 1: `TorneoPortada`**, una línea con enlace a `/torneo`. Si hay cruce propio sin jugar: «{nombre} pelea a las {HH:MM}, {ronda}». Si no y no hay inscritos míos: «Mañana hay torneo. Inscribe a tu peleón». Si ya hay: «{nombre} va en el torneo de mañana». Mientras carga o si falla, nada.
- [ ] **Step 2: «Cómo se juega»**, sección `#torneo`: inscripción, 4 mínimo, 2 por persona, horario, que pelean como estaban a medianoche, que no da experiencia, y la copa. Los números salen del motor.
- [ ] **Step 3: e2e** (`E2E_PORT` y base propios), sembrando como `duos.spec.ts`:
  - inscribirse, recargar, seguir inscrito y quitarse;
  - con 4 inscripciones de hoy y `cerrarTorneos()`, poner `visibleDesde` de todo en el futuro: se ven los cruces de la primera ronda y ningún «Ver»; luego en el pasado: ver una pelea y volver al cuadro;
  - el campeón lleva la copa en su ficha;
  - a 390 px, `/torneo` no tiene desplazamiento horizontal.

  Correr `pnpm e2e e2e/torneo.spec.ts` → PASS.
- [ ] **Step 4:** `ux-reviewer` sobre `/torneo` y `/torneo/pelea/:id` a 390 y 1280 px (es una pantalla nueva), y arreglar lo que encuentre.
- [ ] **Step 5:** novedades con la fecha del despliegue y `ULTIMA_NOVEDAD`; documentos. `pnpm check` → verde. Queda listo el PR 1.

### Task 8: Avisos de ronda (PR 2)

**Files:** Modify `apps/server/src/push.ts`, `relojTorneo.ts` (+ tests), `index.ts`, `apps/web/src/AvisarPeleas.tsx`, `pages/Torneo.tsx`, `pages/ComoSeJuega.tsx`.

**Interfaces — Produces:**

```ts
// push.ts: el envio por lotes sale de avisarPeleasDeVuelta, que pasa a usarlo sin cambiar de firma
export async function enviarAvisos(envios: { sub: PushSubscription; payload: string }[], enviar: EnviarPush, log?: FastifyBaseLogger, esperaMaxMs?: number): Promise<{ enviados: number; borrados: number }>;
export function prepararPush(): EnviarPush | null; // null sin claves VAPID; las fija una vez
// relojTorneo.ts
export async function avisarRonda(ahora: Date, enviar: EnviarPush, log?: FastifyBaseLogger): Promise<{ enviados: number; borrados: number } | null>; // null: nada que avisar
```

- [ ] **Step 1: tests que fallan.** A las 20:00, un aviso por suscripción de cada guardián que peleó esa ronda; uno solo si jugaron sus dos peleones; ninguno a quien pasó directo ni a quien cayó antes. Segunda llamada → `null`. Dos llamadas a la vez → un solo envío. Arrancando a las 20:59 se avisa la ronda de las 20:00; con la última a las 21:00 y arrancando a las 22:01, no se envía y queda avisada. El texto no contiene el nombre del ganador ni «ganó» o «perdió». Los tests de `push.test.ts` siguen igual.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. La última ronda con `visibleDesde <= ahora`; `updateMany` de `rondasAvisadas` con el valor leído como condición, antes de enviar; solo se envía si empezó hace menos de una hora. TTL de 3 horas. Texto exacto: título «Torneo»; cuerpo «Ya se jugó tu pelea de {cuartos | semifinales | octavos}. Entra a verla.», «Ya se jugó tu pelea de la ronda {N}. Entra a verla.» o «Ya se jugó tu final. Entra a verla.». `url`: `/torneo/pelea/<id>`, o `/torneo` si jugaron los dos. `programarTorneo` lo llama tras `cerrarTorneos`. **Step 4:** PASS.
- [ ] **Step 5: web.** La casilla pasa a «Avisarme de mis peleas», con «A medianoche, si ayer peleaste, y en cada ronda del torneo que juegues.». En `/torneo`, con un peleón inscrito, el botón «Avísame»; tras activarlo ahí: «Te avisaremos en cada ronda.» (`AvisarPeleas` recibe ese texto por prop). Añadirlo a «Cómo se juega».
- [ ] **Step 6:** `pnpm check` → verde. Probar un aviso real en un navegador con claves VAPID locales, y decirlo si no se pudo.
