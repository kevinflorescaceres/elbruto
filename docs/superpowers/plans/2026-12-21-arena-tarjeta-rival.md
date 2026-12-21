# Arena: carrusel opcional y tarjeta grande Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que el carrusel de rivales del móvil sea una opción (con la lista de siempre como alternativa) y que su tarjeta grande muestre puesto de hoy, cifras comparadas, nombres de armas/mañas/bichos e historial entre los dos.

**Architecture:** `/opponents` devuelve por rival dos campos nuevos (`puestoHoy`, `rachaContigo`), calculados con consultas de solo lectura. La web añade la opción `carruselRivales` a `opciones.ts`; `useCarrusel` solo se activa si la opción lo permite. La tarjeta grande es un componente aparte, con los textos derivados en funciones puras testeadas.

**Tech Stack:** Fastify + Prisma ($queryRaw), Zod en `packages/shared`, React 19 + TanStack Query, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-21-arena-tarjeta-rival-design.md`

## Global Constraints

- Worktree `../elbruto-arena-tarjeta`, rama `feat/arena-tarjeta-rival`, desde main (cfec806). #139 no se mergea antes.
- Commits: Conventional Commits en español, una línea, sin trailers. **Solo cuando Kevin lo pida**; los pasos «Commit» proponen el mensaje.
- El servidor no decide reglas de juego: las consultas nuevas son solo lectura.
- Todo lo que cruza la red, por esquema Zod de `packages/shared`.
- Textos de la interfaz con tildes; comentarios del código sin tildes.
- Escritorio (≥ 48rem) no cambia. La tarjeta chica de la lista no cambia.
- Verificar con `pnpm check` en un solo turno; e2e solo el spec afectado (`pnpm e2e e2e/arena.spec.ts`). Editar con Edit/Write.
- Antes de tocar `apps/server`, leer `apps/server/CLAUDE.md`; antes de tocar `apps/web`, `apps/web/CLAUDE.md`.

## Review Focus

1. Rival bot o que no ha peleado hoy: sin puesto, y la columna izquierda no deja hueco raro (test en Task 1 y Task 3).
2. `RachaRival` con racha 0 o inexistente: no se muestra historial (test en Task 3, `textoHistorial(0)` y `null`).
3. Rival con muchas armas/mañas/bichos: la tarjeta sigue cabiendo entera en 360×640 (máximo 3 nombres por tipo y «y N más»; test en Task 3 y e2e en Task 4).
4. Opción apagada en el móvil: ni carrusel ni estilos de `.rivales` (cabecera compacta, botón fijo) se aplican; se toca para elegir y se confirma como antes (e2e en Task 4).
5. Opciones guardadas antes de esta (sin la clave): el carrusel queda activado (test en Task 2).

---

### Task 1: `/opponents` con puesto de hoy e historial

**Files:**
- Modify: `packages/shared/src/api.ts:249-250` (esquema de opponents)
- Modify: `apps/server/src/hoy.ts` (sacar la tabla del día a una función)
- Modify: `apps/server/src/routes.ts:452-495` (handler de opponents)
- Test: `apps/server/src/api.test.ts` (junto a los tests de opponents, ~l. 228-290)

**Interfaces:**
- Produces (shared):
  - `rivalArenaSchema = bruteProfileSchema.extend({ puestoHoy: z.number().int().positive().nullable(), rachaContigo: z.number().int().nullable() })`
  - `opponentsSchema = z.object({ opponents: z.array(rivalArenaSchema) })`
  - `export type RivalArena = z.infer<typeof rivalArenaSchema>`
  - Semántica: `puestoHoy` = `rank` de la tabla del día (la de `/api/hoy`, sin el filtro `wins > 0`), nulo si es bot o no ha peleado hoy. `rachaContigo` = `RachaRival.racha` con `desdeId` = tu peleón y `contraId` = el rival: positivo, le vienes ganando; negativo, te gana; nulo si no hay fila o es 0.
- Produces (server): `export async function tablaDelDia(): Promise<FilaSql[]>` en `hoy.ts` (la consulta CTE actual, con `desde = inicioDelDia()` y `hoy = gameDay()` dentro); `/api/hoy` pasa a usarla.

- [ ] **Step 1: Tests que fallan** en `api.test.ts`:
  - `'opponents trae el puesto de hoy de quien ha peleado hoy, y nulo para bots y para quien no'`: con `mine` y tres humanos de su nivel, uno pelea hoy (y gana) con otro; un bot de relleno. Esperar: el que ganó `puestoHoy === 1`, el que perdió `puestoHoy === 2`, el que no peleó `null`, el bot `null`.
  - `'opponents trae la racha contra ti: positiva si le vienes ganando, nula sin historial'`: crear a mano `RachaRival { desdeId: mine.id, contraId: rivalA.id, racha: 2 }` y `{ desdeId: mine.id, contraId: rivalB.id, racha: -1 }`; rivalC sin fila. Esperar `2`, `-1`, `null`.
- [ ] **Step 2:** `pnpm --filter @camorra/server exec vitest run src/api.test.ts -t opponents` → FAIL (campos ausentes / esquema).
- [ ] **Step 3:** Esquema en shared; `tablaDelDia()` en `hoy.ts`; en el handler, tras `findMany`, en paralelo `tablaDelDia()` y `prisma.rachaRival.findMany({ where: { desdeId: row.id, contraId: { in: ids } } })`; mapear por slug e id. Racha 0 → `null`. Comentario `ponytail:` junto a `tablaDelDia` en el handler: escanea las peleas del día en cada tanda.
- [ ] **Step 4:** Mismo comando → PASS; también los tests de `/api/hoy` siguen en verde (`-t hoy`).
- [ ] **Step 5: Commit** — `feat(server): los rivales de la arena traen su puesto de hoy y la racha contra ti`

### Task 2: Opción «carrusel de rivales»

**Files:**
- Modify: `apps/web/src/opciones.ts`, `apps/web/src/pages/Opciones.tsx`
- Test: `apps/web/src/opciones.test.ts`

**Interfaces:**
- Produces: `Opciones.carruselRivales: boolean`, por defecto `true`; esquema con `.default(true)`.

- [ ] **Step 1: Tests que fallan**: actualizar `'sin nada guardado…'` para esperar `carruselRivales: true` en `todas`; `'guardar y leer'` con `carruselRivales: false`; nuevo `'lo guardado antes de carruselRivales activa el carrusel'`: `leerOpciones(memoria('{"novedadesAlEntrar":false,"peleasAlEntrar":false}'))` → `{ novedadesAlEntrar: false, peleasAlEntrar: false, carruselRivales: true }`.
- [ ] **Step 2:** `pnpm --filter @camorra/web exec vitest run src/opciones.test.ts` → FAIL.
- [ ] **Step 3:** Campo en `Opciones`, `OPCIONES_POR_DEFECTO` y esquema. En `Opciones.tsx`, tercera casilla con el mismo patrón, textos exactos:
  - `<strong>Elegir rival deslizando tarjetas</strong>`
  - `<span className="apagado">En el móvil, un rival grande cada vez, con sus armas, sus cifras junto a las tuyas y cómo os ha ido. Sin marcar, la lista de siempre.</span>`
- [ ] **Step 4:** Mismo comando → PASS.
- [ ] **Step 5: Commit** — `feat(web): opción para elegir rival en carrusel o en lista`

### Task 3: Tarjeta grande del rival

**Files:**
- Create: `apps/web/src/rivalDetalle.ts` (textos puros), `apps/web/src/rivalDetalle.test.ts`
- Create: `apps/web/src/TarjetaRival.tsx` (contenido de la tarjeta grande)
- Modify: `apps/web/src/useCarrusel.ts` (permitirlo o no)
- Modify: `apps/web/src/pages/Arena.tsx` (opción + tarjeta grande)
- Modify: `apps/web/src/styles.css` (bloque `.rivales`, ~l. 1085-1210)

**Interfaces:**
- Consumes: `RivalArena` (Task 1), `leerOpciones().carruselRivales` (Task 2), `cifraEnCombate`, `ESTADISTICAS` de `ui.tsx`, `getWeapon/getSkill/getPet` de `@camorra/engine`.
- Produces:
  - `textoHistorial(racha: number | null): string | null` — `null`/`0` → `null`; `1` → `'Le ganaste la última'`; `n>1` → `` `Le has ganado las últimas ${n}` ``; `-1` → `'Te ganó la última'`; `n<-1` → `` `Te ha ganado las últimas ${-n}` ``.
  - `nombresCortos(nombres: readonly string[], max = 3): string` — `['A','B']` → `'A, B'`; 5 nombres → `'A, B, C y 2 más'`; vacío → `''`.
  - `textoPuesto(puesto: number | null): string | null` — `4` → `'4º hoy'`; `null` → `null`.
  - `useCarrusel(total: number, permitido = true)` — `activo = permitido && esMovil`.
  - `TarjetaRival({ rival, yo }: { rival: RivalArena; yo: BruteProfile | undefined })`.

- [ ] **Step 1: Tests que fallan** en `rivalDetalle.test.ts`, con los valores exactos de arriba para las tres funciones (incluido `textoHistorial(0) === null`).
- [ ] **Step 2:** `pnpm --filter @camorra/web exec vitest run src/rivalDetalle.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `rivalDetalle.ts` → PASS.
- [ ] **Step 4: `TarjetaRival`.** Dos columnas:
  - Izquierda: `Fighter` (como hoy), debajo `SelloRacha`, marca de gigante (`+N niveles`) y `textoPuesto`. Si no hay ninguno de los tres, sin hueco.
  - Derecha, en este orden: nombre; `Nivel N · V de vida · récord`; las cuatro cifras como `Etiqueta suya (tú mía)`, con `cifraEnCombate` en los dos lados y una marca cuando la suya es mayor o menor (flecha y clase, no solo color; `aria-label` p. ej. «Fuerza 14, tú 11»); `Armas:`, `Mañas:`, `Bichos:` con `nombresCortos` (fila omitida si está vacía; «Puños» no cuenta: solo `rival.weapons`); `textoHistorial` si no es nulo. Sin `yo` (cargando), las cifras sin comparación.
- [ ] **Step 5: Arena.** `const [{ carruselRivales }] = useState(leerOpciones)`; `useCarrusel(total, carruselRivales)`; la caja lleva `rivales` solo si `carruselRivales` (sin la clase, ninguna regla móvil de `.rivales` ni `:has(.rivales)` aplica: comprobar en `styles.css`). Con `carrusel.activo`, la tarjeta pinta `<TarjetaRival>`; si no, la `ficha-mini` de siempre sin cambios.
- [ ] **Step 6: Estilos** en el bloque móvil de `.rivales`: rejilla de dos columnas, izquierda de ancho fijo con el peleón, sellos apilados; marcas de cifras con tokens existentes. Comprobar a 360×640 y 412×915 que la tarjeta y el botón de pelear caben sin scroll.
- [ ] **Step 7:** `pnpm check` → verde.
- [ ] **Step 8: Commit** — `feat(web): la tarjeta grande del rival muestra su puesto, cifras, equipo e historial`

### Task 4: e2e, novedades y revisión

**Files:**
- Modify: `e2e/arena.spec.ts`, `apps/web/src/novedades.ts`

- [ ] **Step 1: e2e** en `arena.spec.ts`:
  - `'en el móvil, con el carrusel apagado en Opciones, sale la lista y se elige tocando'`: 412×915, desmarcar «Elegir rival deslizando tarjetas» en `/opciones`, ir a la arena: la caja no tiene clase `rivales`, se ven varias tarjetas a la vez, tocar una muestra «Pelear contra <nombre>».
  - Ampliar el de `'en el móvil el rival cabe entero…'`: la tarjeta centrada contiene «Armas:» o «Mañas:» si el rival tiene, y una cifra con «tú»; sigue cabiendo entera.
- [ ] **Step 2:** `pnpm e2e e2e/arena.spec.ts` → PASS.
- [ ] **Step 3: Novedades:** sumar a la entrada del 2026-12-21 (la de #138/#139) una línea sobre la tarjeta y la opción; si se despliega otro día, cambiar fecha y `ULTIMA_NOVEDAD`.
- [ ] **Step 4: Revisión:** `ux-reviewer` sobre la arena a 360 y 412 px, encargo cerrado: tarjeta grande y la opción apagada; no mirar escritorio.
- [ ] **Step 5: Commit** — `test(e2e): arena con el carrusel apagado y tarjeta grande completa`
