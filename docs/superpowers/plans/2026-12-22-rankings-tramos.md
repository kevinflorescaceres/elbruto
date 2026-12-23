# Rankings por tramos (PR 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** La tabla del día se parte en dos tramos de nivel, cuenta solo los ataques y se ve en la portada y en `/ranking`.

**Architecture:** Las reglas (tramo, orden, tope por persona, cuánto falta para el podio) son funciones puras en `packages/engine/src/tablas.ts`. El servidor lee los ataques de hoy y expone `GET /api/rankings`. La portada y `/ranking` comparten un componente de tabla.

**Tech Stack:** TypeScript, Fastify, Prisma, Zod, React, TanStack Query, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-rankings-tramos-design.md`. Las rachas de podio (PR 2) y la defensa (PR 3) tendrán su plan.

## Global Constraints

- Tramos: 1-8 y 9 o más. 6 ataques normales más el gratis. 2 peleones por persona. Podio de 3.
- Portada: 5 filas. `/ranking`: 10 filas.
- Lo que hacen otros nunca mueve a un peleón en la tabla.
- El motor no usa `Date` ni imports no relativos. No cambia el combate: `ENGINE_VERSION` se queda igual.
- `/api/hoy` conserva todos sus campos (pestañas abiertas con la web anterior).
- Textos del jugador con tildes; comentarios sin ellas. En la portada, nada de información en subtítulos.
- **No commitear ni hacer push hasta que Kevin lo pida.** Cada tarea termina con sus tests en verde.
- Tests con base propia: `DATABASE_URL` y `TEST_DATABASE_URL` a `camorra_e2e_rankings`; e2e con `E2E_PORT=3225`.

## Review Focus

- Un peleón sube del nivel 8 al 9 a mitad del día: sigue entero en la tabla 1-8 (tarea 1).
- Un peleón con 9 ataques por reclutas: del séptimo normal en adelante no suma, y el gratis suma aunque sea el último (tarea 1).
- Peleones sin guardián: cada uno va por su cuenta, no comparten el tope de dos (tarea 1).
- Mi tercer mejor peleón del tramo: no ocupa puesto y no se le promete «a 1 del podio» (tareas 1 y 4).
- Día recién empezado, con una tabla vacía: se ve un mensaje y los botones de tramo siguen ahí (tarea 5).

---

### Task 1: Reglas de la tabla en el motor

**Files:** Create `packages/engine/src/tablas.ts`, `packages/engine/src/tablas.test.ts`; Modify `packages/engine/src/index.ts`

**Interfaces (produces):**

```ts
export type TramoId = 'bajo' | 'alto';
export interface Tramo { id: TramoId; desde: number; hasta: number | null }
export const TRAMOS: readonly Tramo[]; // bajo 1-8, alto 9-null
export const ATAQUES_DE_TABLA = 6;
export const PELEONES_POR_PERSONA = 2;
export const PODIO = 3;
export function tramoDeNivel(nivel: number): TramoId;

export interface AtaqueDelDia {
  peleon: string; dueno: string | null; rival: string;
  nivel: number; nivelRival: number; // al pelear
  gano: boolean; gratis: boolean;
}
export interface FilaTabla {
  peleon: string; dueno: string | null;
  rank: number | null;  // null: sin victorias, o ya hay dos de su dueno por delante
  wins: number; losses: number;
  ventaja: number;      // suma de nivelRival - nivel en las victorias que cuentan
  quedan: number;       // ataques que aun cuentan: normales libres + 1 si no uso el gratis
}
/** `ataques`, del mas antiguo al mas reciente. Las filas con rank van primero y en orden. */
export function tablasDelDia(ataques: readonly AtaqueDelDia[]): Record<TramoId, FilaTabla[]>;
/** Victorias que faltan. 0 si ya esta; null si no le alcanza o si dos de su dueno van delante. */
export function faltanParaPodio(tabla: readonly FilaTabla[], peleon: string, dueno: string | null): number | null;
```

- [ ] **Step 1: Tests que fallan** en `tablas.test.ts`, con un ayudante `ataque(parcial)` (por defecto: nivel 5 contra 5, gana, no gratis, dueño `d-<peleon>`):

| Test | Comprueba |
| --- | --- |
| `los cortes` | `tramoDeNivel` de 1, 8, 9 y 30 da bajo, bajo, alto, alto |
| `subir de nivel no cambia de tabla` | primer ataque a nivel 8 y segundo a nivel 9: ambos en `bajo`, `wins` 2 |
| `defender no cuenta` | A ataca a B y pierde: B no aparece en ninguna tabla |
| `cuentan seis y la gratis` | 7 victorias normales a rivales distintos y luego la gratis: `wins` 7, `quedan` 0 |
| `repetir victoria no suma` | gana dos veces a X: `wins` 1, `quedan` 5 (gasta cupo igual) |
| `la revancha suma` | pierde y luego gana a X: 1-1 |
| `orden` | por `wins`; a igualdad, `ventaja` (gana a +1 antes que a −1); después menos `losses`; después quien logró antes su última victoria que cuenta; después `peleon` |
| `dos por persona` | tres del mismo dueño y uno de otro, todos con victorias: el tercero con `rank` null y los demás 1, 2 y 3 |
| `sin dueno no comparten tope` | tres con `dueno: null`: los tres con puesto |
| `sin victorias no hay puesto` | solo derrotas: `rank` null, `losses` contadas |
| `faltan` | 0 en el podio; tercero con 3 y yo con 2: 2; podio con hueco y yo sin victorias: 1; un peleón que no ha atacado se trata como 0 victorias y `quedan` 7; null si faltan más que `quedan` y null si dos de mi dueño van delante |

- [ ] **Step 2:** `pnpm --filter @camorra/engine exec vitest run src/tablas.test.ts` → falla: el módulo no existe.
- [ ] **Step 3: Implementar.** Para superar al tercero se pide siempre una victoria más que él (`tercero.wins - mias + 1`), sin prometer desempates. Exportar desde `index.ts`.
- [ ] **Step 4:** el mismo comando → en verde.

### Task 2: `GET /api/rankings`

**Files:** Create `apps/server/src/rankings.ts`, `apps/server/src/rankings.test.ts`; Modify `packages/shared/src/api.ts`, `apps/server/src/app.ts`

**Interfaces:** Consumes la tarea 1. Produces:

```ts
// shared
export const filaTramoSchema; // rank: number|null, name, slug, level, wins, losses, appearance
export const rankingsSchema;  // {
//   tramos: { id: 'bajo'|'alto', desde, hasta: number|null, participantes, filas: filaTramo[] }[],
//   mios: (filaTramo & { tramo: 'bajo'|'alto', faltan: number|null })[],
//   cierraA: iso datetime }
export type Rankings; export type FilaTramo;
// server
export async function tablasDeHoy(): Promise<Record<TramoId, FilaTabla[]>>; // `peleon` = Brute.id
export function registerRankings(app: FastifyInstance): void;
```

- [ ] **Step 1: Tests que fallan** en `rankings.test.ts`, con los ayudantes de `api.test.ts` (extraerlos a un módulo de tests si no están exportados):
  - Dos ataques ganados al mismo rival y uno a un bot: mi fila 2-0, `participantes` 1 y el rival en ninguna tabla.
  - Los ataques de hace dos días no cuentan.
  - Con mi peleón de nivel 9, sale en `alto`.
  - `mios` trae todos mis peleones, también uno que no ha peleado: `rank` null, 0-0, el tramo de su nivel y `faltan` 1.
  - Sin cookie: `mios` vacío y ningún guardián creado.
  - `ATAQUES_DE_TABLA === FIGHTS_PER_DAY`.
- [ ] **Step 2:** `pnpm --filter @camorra/server exec vitest run src/rankings.test.ts` → falla con 404.
- [ ] **Step 3: Implementar.** Ataques desde `inicioDelDia()` por `createdAt` ascendente, solo de atacantes que no son bots, con los niveles de `snapshotA` y `snapshotB` y `gratis = rivalDelDia`. No leer `log`. `filas` lleva las 10 primeras con puesto; `participantes`, los que han atacado. El nivel mostrado es el actual.
- [ ] **Step 4:** el mismo comando → en verde.

### Task 3: Arena y recomendadas usan la tabla nueva

**Files:** Modify `apps/server/src/routes.ts` (`/opponents`), `apps/server/src/recomendadas.ts`, `packages/engine/src/recomendadas.ts` (comentario de `porEncima`: defender ya no suma), `apps/server/src/api.test.ts`

**Interfaces:** Consumes `tablasDeHoy()` y `tramoDeNivel`.

- [ ] **Step 1: Tests que fallan:** un rival que solo ha ganado defendiendo llega con `puestoHoy` null; la recomendada «puesto» nunca propone a uno del otro tramo, aunque se le pueda atacar (nivel 8 contra 9).
- [ ] **Step 2: Implementar.** `puestoHoy` es el puesto del rival en su propio tramo. A `elegirRecomendadas` se le pasa solo la tabla del peleón: la de su primer ataque de hoy o, si no ha atacado, la de su nivel. Solo filas con puesto. `tablaDelDia` queda solo para `/api/hoy`.
- [ ] **Step 3:** `pnpm --filter @camorra/server exec vitest run src/api.test.ts` → en verde.

### Task 4: Tabla del tramo en la portada

**Files:** Create `apps/web/src/TablaTramo.tsx`, `apps/web/src/AyudaRanking.tsx`; Modify `apps/web/src/api.ts`, `hooks.ts:110`, `pages/Brute.tsx:123`, `PortadaDiaria.tsx`, `portada.ts`, `portada.test.ts`, `FilaRanking.tsx`, `pages/Home.tsx`, `Llegada.tsx`, `styles.css`, `e2e/flujo.spec.ts`

**Interfaces (produces):**

```ts
api.rankings(): Promise<Rankings>               // queryKey ['rankings']
textoTramo(t: Pick<Tramo, 'desde' | 'hasta'>): string // 'Niveles 1-8' · 'Nivel 9 o más'
textoPodio(faltan: number | null): string | null      // ya existe, no cambia
textoGanadas(n: number): string                       // '1 ganada' · '5 ganadas'
<TablaTramo tramo mios={Rankings['mios']} filas={5 | 10} elegido={slug | undefined} />
<AyudaRanking />
```

- [ ] **Step 1: Tests que fallan** en `portada.test.ts` para `textoTramo` y `textoGanadas`. Quitar los de `victoriasParaPodio`, que pasa al motor.
- [ ] **Step 2: Implementar la tabla.** Cabecera: `textoTramo`, el «?» y la cuenta atrás del cierre. `FilaRanking` muestra «N ganadas» en lugar del récord. Bajo la tabla, la fila del elegido si no cabe, con `textoPodio(faltan)` como etiqueta. Tabla vacía: «Nadie ha ganado todavía hoy. Estrena el día.».
- [ ] **Step 3: La ayuda,** con el mismo `Modal` y la misma clase `ayuda-abrir` que `AyudaPeleas` en `Arena.tsx`. Título «Cómo se sube» y estas líneas:
  - Cuentan las peleas que ganas atacando, una por rival.
  - Valen tus 6 primeras y la gratis.
  - Si hay empate, va primero quien venció a rivales de más nivel que el suyo.
  - Entran tus dos mejores peleones.
- [ ] **Step 4: La portada.** `RankingDelDia` muestra el tramo del peleón elegido en el selector y cambia con él. El `preferido` de `turnoElegido` es el mío con mejor puesto. El enlace dice «Ver rankings». `useRenovarAlCierre` y los refrescos tras pelear invalidan también `['rankings']`. En `Llegada`, el tramo con más participantes; si tiene menos de 3 filas, la tabla de siempre, como hoy.
- [ ] **Step 5: e2e.** En `flujo.spec.ts`, el título pasa a `Niveles 1-8` y mi fila sigue marcada; el «?» abre «Cómo se sube».
- [ ] **Step 6:** `pnpm --filter @camorra/web exec vitest run src/portada.test.ts` y `pnpm e2e e2e/flujo.spec.ts` → en verde.

### Task 5: `/ranking` con «Hoy» y «De siempre»

**Files:** Modify `apps/web/src/pages/Ranking.tsx`, `styles.css`, `e2e/esperas.spec.ts`; Create `apps/web/src/RankingDeHoy.tsx`, `e2e/rankings.spec.ts`

**Interfaces:** Consumes `TablaTramo`, `AyudaRanking`, `api.rankings`. La página actual pasa a ser la vista `?ver=siempre` sin cambios de contenido.

- [ ] **Step 1: e2e que falla,** `rankings.spec.ts`:
  - `/ranking` abre en «Hoy», en el tramo de mi último peleón visto en la portada o, si no hay, en el de más participantes.
  - Cada botón de tramo dice «vas N.º», «a N del podio» o «sin pelear», según mi mejor peleón de ese tramo; sin peleones ahí, solo el nombre.
  - Un tramo vacío muestra su mensaje y deja cambiar al otro.
  - «De siempre» lleva a `?ver=siempre`, y recargar o volver atrás conserva la vista.
- [ ] **Step 2: Implementar** con botones `aria-pressed` y la clase `.pestanas`, como la arena. `esperas.spec.ts` pasa a `/ranking?ver=siempre`, y se añade el mismo caso para «Hoy» con `**/api/rankings`.
- [ ] **Step 3:** `pnpm e2e e2e/rankings.spec.ts e2e/esperas.spec.ts` → en verde.

### Task 6: Novedades, docs y revisión

**Files:** Modify `apps/web/src/novedades.ts`, `apps/web/src/novedadesVista.ts`, `plan.md` (rutas y API), `docs/CONTEXTO-DISENO.md`

- [ ] **Step 1:** Novedad, tipo «nuevo», sujeto «Rankings por nivel»: «la tabla del día se divide en niveles 1-8 y 9 o más. Cuentan las peleas que ganas atacando, una por rival, y entran tus dos mejores peleones.». La fecha, la del despliegue previsto, igual que `ULTIMA_NOVEDAD`.
- [ ] **Step 2:** `pnpm check` → en verde.
- [ ] **Step 3:** Un solo script de capturas a 360, 390 y 1280 px: portada, `/ranking` en ambas vistas, tramo vacío y ayuda abierta. Leerlas juntas y corregir.
- [ ] **Step 4:** `ux-reviewer` sobre portada y `/ranking`; corregir lo que confirme.
- [ ] **Step 5:** Actualizar la memoria `rankings-tramos` y esperar a que Kevin pida commit y PR.
