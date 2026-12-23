# Competencia y Ranking por separado: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** sacar lo de hoy de `/ranking` a una página nueva, `/competencia`, con podio dibujado, y dejar `/ranking` solo con el histórico.

**Architecture:** el motor expone los ataques que quedan y la API suma dos campos. La web reparte la página actual en dos; lo que decide qué texto o qué puesto sale va en funciones puras (`competencia.ts`), y las páginas solo pintan. El podio usa `figuraDe` y `plaza.svg`, que ya existen.

**Tech Stack:** TypeScript, React, TanStack Query, Fastify, Zod, Vitest, Playwright. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-23-competencia-design.md`. Maqueta elegida: «Competencia A: el cajón» y «Ranking» en https://claude.ai/artifact/HXQUWMXAjJJabZieQF6qGp

## Global Constraints

- Worktree `/home/lenovoloq0/code/elbruto-competencia`, rama `feat/competencia`, encima de `feat/rankings-tramos` (#155).
- **No commitear hasta que Kevin lo pida.** Por eso las tareas acaban en una comprobación y no en un commit. Cuando lo pida, dos: `feat(web): competencia del día en su página, con podio, y ranking solo histórico` y `style(web): pestañas como solapas de madera en la arena`. Sin cuerpo ni atribución.
- El servidor no contiene reglas: los ataques que quedan los calcula el motor. `ENGINE_VERSION` no cambia (no cambia el combate).
- Todo lo que cruza la red va en los esquemas de `packages/shared`. `fetch` solo en `api.ts`.
- Colores, tamaños y espacios, de variables de `:root`. Único punto de corte: 48rem.
- Textos del jugador con tildes; comentarios del código sin ellas.
- Editar con Edit/Write. Antes de tocar `art/`, leer `.claude/rules/arte.md`.

## Review Focus

- Peleón con una mejora pendiente: no puede pelear, así que se ofrece «Elegir mejora» y no «Buscar pelea» (tarea 3).
- Aún le cuentan ataques en la tabla pero ya no le quedan peleas hoy: no sale el botón (tarea 3).
- Nombre de 20 caracteres en un escalón a 360 px: se parte en dos líneas y no ensancha la página (tarea 4).
- Página abierta al cerrar el día: el podio se vacía y sale la tabla nueva sin recargar (tarea 4).
- 50 caras en `/ranking` en un teléfono lento: hoy se evitan a propósito, y no pueden frenar la página (tarea 5).

---

### Task 1: Ataques que quedan y apariencia en la API

**Files:**
- Modify: `packages/engine/src/tablas.ts`, `packages/engine/src/index.ts` (si no reexporta todo el módulo), `packages/shared/src/api.ts`, `apps/server/src/rankings.ts`, `apps/server/src/routes.ts:353`
- Test: `packages/engine/src/tablas.test.ts`, `apps/server/src/rankings.test.ts`, `apps/server/src/api.test.ts:850`

**Interfaces:**
- Produces: `ataquesQueQuedan(tabla: readonly FilaTabla[], peleon: string): number`; `Rankings['mios'][number].quedan: number`; `Ranking['brutes'][number].appearance: Appearance`.

- [ ] **Step 1: Pruebas que fallan**

```ts
// tablas.test.ts, con los ayudantes que ya tiene el archivo para crear ataques
it('a quien no ha atacado le quedan todos, con la gratis', () => {
  expect(ataquesQueQuedan([], 'x')).toBe(ATAQUES_DE_TABLA + 1);
});
it('a quien ya ataco, los de su fila', () => {
  // dos ataques normales de 'x', sin usar la gratis
  expect(ataquesQueQuedan(tabla, 'x')).toBe(ATAQUES_DE_TABLA - 2 + 1);
});
```

En `rankings.test.ts`: en «cuenta solo los ataques…» (3 ataques) el `mios[0]` lleva `quedan: 4`; en «los de nivel 9…» el que no peleó lleva `quedan: 7`. En `api.test.ts:850`: `expect(res.body.brutes[0].appearance).toEqual(fuerte.appearance)` (leer la apariencia de la base si el ayudante no la trae).

- [ ] **Step 2: Ver que fallan.** `pnpm --filter @camorra/engine exec vitest run src/tablas.test.ts` y `pnpm --filter @camorra/server exec vitest run src/rankings.test.ts src/api.test.ts`.
- [ ] **Step 3: Implementar.** `faltanParaPodio` usa `ataquesQueQuedan` en vez de repetir el `ATAQUES_DE_TABLA + 1`. En `shared`: `quedan: z.number().int().nonnegative()` en `mios` y `appearance: appearanceSchema` en `rankingSchema`. En `/api/ranking`, `appearanceSchema.parse(row.appearance)`, como en `aFila`.
- [ ] **Step 4: Ver que pasan** con las mismas órdenes.

### Task 2: Las decisiones de la página, sin React

**Files:**
- Create: `apps/web/src/competencia.ts`, `apps/web/src/competencia.test.ts`
- Modify: `apps/web/src/portada.test.ts` (el ayudante `mio` necesita `quedan`)

**Interfaces:**
- Consumes: `Rankings`, `FilaTramo` y `Ranking` de shared, con los campos de la tarea 1.
- Produces:
  - `podioDe(filas: readonly FilaTramo[]): (FilaTramo | null)[]`: siempre `PODIO` elementos.
  - `miDelTramo(mios: Rankings['mios'], tramo: TramoId, visto: string | null): Rankings['mios'][number] | undefined`: el visto si es del tramo; si no, el primero de ese tramo.
  - `situacion(mio: Rankings['mios'][number]): { texto: string; puedeSubir: boolean }`
  - `porNivel<T extends { level: number }>(filas: readonly T[]): { nivel: number; filas: T[] }[]`: conserva el orden.

- [ ] **Step 1: Pruebas que fallan**

```ts
expect(podioDe([])).toEqual([null, null, null]);
expect(podioDe([f1])).toEqual([f1, null, null]);
expect(podioDe([f1, f2, f3, f4])).toEqual([f1, f2, f3]);

expect(miDelTramo([a, b], 'bajo', 'b')?.slug).toBe('b');
expect(miDelTramo([a, b], 'bajo', 'de-otro-tramo')?.slug).toBe('a');
expect(miDelTramo([], 'bajo', null)).toBeUndefined();

it.each([
  [{ rank: 2, wins: 2, faltan: 0, quedan: 3 }, 'Va 2.º. Le quedan 3 ataques para defenderlo.', true],
  [{ rank: 1, wins: 6, faltan: 0, quedan: 0 }, 'Va 1.º y ya no le quedan ataques.', false],
  [{ rank: 8, wins: 2, faltan: 3, quedan: 4 }, 'Va 8.º, a 3 victorias del podio. Le quedan 4 ataques.', true],
  [{ rank: 4, wins: 3, faltan: 1, quedan: 1 }, 'Va 4.º, a una victoria del podio. Le queda 1 ataque.', true],
  [{ rank: null, wins: 0, faltan: 1, quedan: 7 }, 'A una victoria del podio. Le quedan 7 ataques.', true],
  [{ rank: 6, wins: 1, faltan: null, quedan: 1 }, 'Va 6.º. Hoy ya no llega al podio.', false],
  [{ rank: null, wins: 0, faltan: null, quedan: 0 }, 'Hoy ya no llega al podio.', false],
  [{ rank: null, wins: 2, faltan: null, quedan: 2 }, 'Por delante ya van dos tuyos: hoy no entra en la tabla.', false],
])('%o', (parcial, texto, puedeSubir) => {
  expect(situacion(mio(parcial))).toEqual({ texto, puedeSubir });
});

expect(porNivel([n11a, n11b, n10])).toEqual([
  { nivel: 11, filas: [n11a, n11b] },
  { nivel: 10, filas: [n10] },
]);
```

- [ ] **Step 2: Ver que fallan.** `pnpm --filter @camorra/web exec vitest run src/competencia.test.ts`
- [ ] **Step 3: Implementar** reutilizando `textoPodio` de `portada.ts`.
- [ ] **Step 4: Ver que pasan**, junto con `src/portada.test.ts`.

### Task 3: Página `/competencia`

**Files:**
- Create: `apps/web/src/pages/Competencia.tsx`, `apps/web/src/Cajon.tsx`, `apps/web/src/MiSituacion.tsx`, `e2e/competencia.spec.ts`
- Modify: `apps/web/src/main.tsx`, `apps/server/src/web.ts` (`[/^\/competencia$/, 'Competencia']`), `apps/server/src/web.test.ts:68`, `apps/web/src/ui.tsx:208,456`, `apps/web/src/styles.css`, `e2e/esperas.spec.ts:20-34`
- Delete: `apps/web/src/RankingDeHoy.tsx`

**Interfaces:**
- Consumes: tarea 2; `FilaRanking`, `AyudaRanking`, `Cuenta`, `useRenovarAlCierre`, `BuscarPelea`, `useMe`, `ultimoVisto`, `tramoInicial`, `textoTramo`, `textoMiTramo`.
- Produces: `CompetenciaPage`; `Cajon({ puestos }: { puestos: (FilaTramo | null)[] })`; `MiSituacion({ mio }: { mio: Rankings['mios'][number] })`; clase CSS `.solapas`, un `role="group"` con botones `aria-pressed`.

- [ ] **Step 1: e2e que falla.** Mover de `rankings.spec.ts` a `competencia.spec.ts` `conTablas`, `boton` (el grupo pasa a llamarse «Qué niveles ver») y las tres pruebas, con `/competencia`, y añadir:
  - Del menú: el enlace «Competencia» va antes que «Ranking» y lleva a `/competencia`, con el título «Competencia de hoy».
  - Una fila en `bajo`: `.cajon li` son 3, en orden 1, 2, 3; el primero enlaza a `/b/otro` y dos dicen «Puesto libre».
  - Con mi peleón a 2: se ve «a 2 victorias del podio», y «Buscar pelea» abre la arena encima, con la dirección `/b/<slug>/arena`.
  - Con `pendingLevelUp` en `/api/me`: sale «Elegir mejora», a `/b/<slug>/level-up`, y no «Buscar pelea».
  - Con `fightsLeftToday: 0` en `/api/me`: ninguno de los dos.
  - Sin peleones: «Crea tu peleón», a `/`.
  - Cambiar de solapa con Enter conserva el foco y la altura del grupo, y la vista va en `?ver=`.
- [ ] **Step 2: Ver que falla.** `E2E_PORT` y base propias (`camorra_e2e_competencia`), nunca `camorra_test`: `pnpm e2e e2e/competencia.spec.ts`.
- [ ] **Step 3: `CompetenciaPage`.** Cabecera «Competencia de hoy», bajada «Gana peleas atacando y súbete al podio.» y la cuenta para el cierre. Después solapas, cajón, mi situación, lista del 4.º al 10.º (`FilaRanking` con `cara` y `delDia`; sin filas no se pinta) y el «?». Cargando: `ListaVacia`. Error: el texto y «Reintentar» de `RankingDeHoy`. `?ver=` desconocido vale como vacío. Ruta con `paginaAparte`.
- [ ] **Step 4: `Cajon`.** Un `<ol>` en orden 1-2-3, colocado 2-1-3 con `order`. Cada puesto es un enlace a la ficha con figura, puesto, nombre, `textoGanadas` y nivel; la figura es `aria-hidden`. Puesto vacío: «Puesto libre» y «Basta 1 ganada». Figuras con `figuraDe` por `dangerouslySetInnerHTML` (como `PeleaPortada`): el 1.º en `victory`, el 2.º en `victoryBiceps`, en el fotograma con los brazos más levantados apilado sobre `COMBATE`, y el 3.º en `REST`. Fondo: `<img src={plaza} alt="">`.
- [ ] **Step 5: `MiSituacion`.** Cara, nombre y `situacion(mio).texto`. El botón solo sale con `puedeSubir` y `fightsLeftToday > 0`: `BuscarPelea` con ese número. Con mejora pendiente, «Elegir mejora» en su lugar. En el móvil, el botón va debajo del texto y a todo el ancho.
- [ ] **Step 6: Estilos** según la maqueta: `.solapas` (la activa en madera y oro, más alta y unida a lo de debajo), `.cajon` con escalones de madera y `.mi-situacion`. Quitar `.pestanas-ranking`.
- [ ] **Step 7: Ver que pasan** el e2e, `e2e/esperas.spec.ts` y `pnpm --filter @camorra/server exec vitest run src/web.test.ts`.

### Task 4: Casos difíciles del cajón

**Files:**
- Modify: `e2e/competencia.spec.ts`, `apps/web/src/styles.css`

- [ ] **Step 1: Pruebas.** A 360 × 740, con tres nombres de 20 caracteres (uno sin espacios): `document.documentElement.scrollWidth === 360` y cada escalón cumple `scrollWidth <= clientWidth`. Al pasar `cierraA` con tres en el podio y la respuesta nueva vacía: los tres puestos pasan a «Puesto libre» sin recargar.
- [ ] **Step 2: Correrlas** y corregir lo que falle (`overflow-wrap: anywhere` en el nombre, columnas `minmax(0, 1fr)`).
- [ ] **Step 3: Volver a correrlas.** Pasan.

### Task 5: Ranking solo histórico

**Files:**
- Modify: `apps/web/src/pages/Ranking.tsx`, `apps/web/src/styles.css`, `apps/web/src/Esqueleto.tsx` (si la forma ya no cuadra), `e2e/esperas.spec.ts:10`
- Create: `e2e/ranking.spec.ts`
- Delete: `e2e/rankings.spec.ts` (ya movido)

**Interfaces:**
- Consumes: `porNivel` y `appearance` en `/api/ranking`.

- [ ] **Step 1: e2e que falla.** En `/ranking`: título «Los más temidos», ningún grupo de botones, el primero en `.jefe` con nivel, ganadas y perdidas, y un `h2` «Nivel N» por grupo en orden descendente. Con un solo peleón sale el retrato y ningún grupo. `/ranking?ver=siempre` y `?ver=bajo` pintan lo mismo. La barra fija con mi peleón sigue.
- [ ] **Step 2: Ver que falla.** `pnpm e2e e2e/ranking.spec.ts`
- [ ] **Step 3: Implementar.** Bajada: «El ranking de siempre: primero el nivel, después las victorias.» Quitar `FiltroRanking`, `SIEMPRE` y la cabecera de columnas. Las filas llevan `cara`, conservan el sello de racha y enseñan ganadas y perdidas sin repetir el nivel. Se mantienen `cuantosHay`, el vacío y el error.
- [ ] **Step 4: Medir las 50 caras.** Con 50 peleones en la base, build de producción y CPU a 1/4: tiempo de la respuesta a la lista pintada, con caras y sin ellas, cinco veces cada una. Cada grupo con `content-visibility: auto`. **Si la mediana con caras suma más de 150 ms, solo llevan cara los 10 primeros.** Apuntar las cifras en el PR.
- [ ] **Step 5: Ver que pasan** `e2e/ranking.spec.ts` y `e2e/esperas.spec.ts`.

### Task 6: Enlaces, novedades y documentación

**Files:**
- Modify: `apps/web/src/PortadaDiaria.tsx:119`, `apps/web/src/Llegada.tsx:224`, `apps/web/src/novedades.ts`, `apps/web/src/TablaTramo.tsx`, `FilaRanking.tsx` y `ultimoVisto.ts` (comentarios que citan `/ranking`), `apps/web/.impeccable/surfaces/src-pages-ranking-tsx.md`
- Create: `apps/web/.impeccable/surfaces/src-pages-competencia-tsx.md`
- Test: `e2e/competencia.spec.ts` (la prueba que sale de la portada)

- [ ] **Step 1: Prueba.** En la portada, «Ver la competencia» lleva a `/competencia` en el tramo del peleón elegido.
- [ ] **Step 2: Enlaces.** Portada: «Ver la competencia». Llegada: con tabla de hoy, «Ver la competencia» a `/competencia`; si no, «Ver ranking» a `/ranking`. `grep -rn "ver=siempre" apps e2e` no devuelve nada, salvo la prueba de la tarea 5.
- [ ] **Step 3: Novedades.** Sustituir la entrada «Rankings por nivel» del #155 por una sola, con la fecha del despliegue: sujeto «Competencia del día», texto «cada día, un podio para los niveles 1-8 y otro para el 9 o más. Cuentan las peleas que ganas atacando, una por rival, y entran tus dos mejores peleones. El ranking de siempre queda en su propia página.»
- [ ] **Step 4: Briefs.** El de ranking describe solo el histórico y cambia «Fuera por ahora: retratos» por lo que saliera de la medición. El de competencia recoge estados y composición.
- [ ] **Step 5: Correr** `pnpm --filter @camorra/web exec vitest run src/novedades.test.ts` y la prueba del paso 1.

### Task 7: Solapas en la arena

**Files:**
- Modify: `apps/web/src/pages/Arena.tsx:222`, `apps/web/src/styles.css:1503,1640,4917`, `apps/web/.impeccable/design-full.md` (The Cartel Rule), `e2e/arena.spec.ts:278`

**Interfaces:**
- Consumes: `.solapas` de la tarea 3.

- [ ] **Step 1: Prueba.** `arena.spec.ts:278` pasa a medir `.solapas` a 360 px con las tres pestañas y la cuenta: `scrollWidth - clientWidth` es 0.
- [ ] **Step 2: Implementar.** El filtro usa `.solapas`; se borran las reglas `.pestanas .boton`. `.pestanas` queda solo para la armería, que ya tiene forma de solapa y no se toca. En apaisado bajo (`max-height: 30rem`) no gana altura.
- [ ] **Step 3: Regla de diseño.** En The Cartel Rule, añadir que la solapa activa también va en madera y oro, porque cuelga del cartel.
- [ ] **Step 4: Correr** `pnpm e2e e2e/arena.spec.ts` y `pnpm --filter @camorra/web exec vitest run src/tokens.test.ts`.

### Task 8: Revisión final

- [ ] **Step 1:** `pnpm check` y los e2e tocados (`competencia`, `ranking`, `esperas`, `arena`, `portada`, `aviso-peleas`, `mis-peleones`). Todo pasa.
- [ ] **Step 2:** Un solo script de capturas a 360 px y 1280 px: competencia con podio lleno, con puestos libres, sin peleones y sin ataques; ranking; arena; menú. Comparar con la maqueta.
- [ ] **Step 3:** `ux-reviewer` sobre `/competencia`, `/ranking` y las solapas de la arena, solo si Kevin da el visto bueno a usar el subagente. Corregir lo que encuentre.
- [ ] **Step 4:** Actualizar la memoria `competencia.md` y pedir permiso para commitear, subir y abrir el PR contra `feat/rankings-tramos`.
