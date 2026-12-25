# Puntos y precio (PR 2 de los premios): plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** la competencia se ordena por puntos (la experiencia de cada ataque que cuenta) y ganarle a alguien del podio de hoy o de ayer suma 2 más, con la marca «Bajó al primero».

**Architecture:** el motor puntúa un ataque a partir de los ataques del día y del podio de ayer; el servidor los lee antes de abrir la transacción de la pelea, guarda el precio en `Fight.precio` y no decide nada. Las tablas se siguen calculando al leer. La web cambia cifras y textos y enseña el «+2» donde se elige rival.

**Tech Stack:** TypeScript, Fastify, Prisma 7, Zod, React, TanStack Query, Vitest, Playwright. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-23-premios-competencia-design.md` (entrega 2).

## Global Constraints

- Worktree `../elbruto-puntos`, rama `feat/puntos-competencia`, encima de `feat/como-se-juega` (#161). Con #160 y #161 mergeados, rebasar sobre `main` antes de empezar. `pnpm install` y `prisma generate`.
- **No se despliega el 24.** Fecha de novedades: la del día que se despliegue.
- No commitear hasta que Kevin lo pida. Commit previsto: `feat: competencia por puntos, con precio por ganarle al podio`. Una línea, sin atribución.
- Bases de prueba `camorra_e2e_premios` y `camorra_e2e_premios_b`, con `TEST_DATABASE_URL`. Suites en paralelo solo con bases distintas.
- Ninguna regla en el servidor. `ENGINE_VERSION` no cambia. El +2 nunca es experiencia ni da ventaja en combate.
- Campos nuevos de la API con `.default(...)`; ninguno desaparece y ningún `z.enum` existente gana valores: la web anterior rechazaría la respuesta entera.
- Textos con la voz de Kevin: frases cortas, de tú, sin lemas ni remates. Tildes en los textos; comentarios sin ellas. Editar con Edit/Write.
- Migración con prefijo de `date -u +%Y%m%d%H%M%S`.

## Decisiones sobre la spec

- **`Podio` no guarda los puntos:** ninguna pantalla los enseña. Si hacen falta, se añade la columna entonces.
- **Perder contra uno ya vencido** da 0 puntos y tampoco cuenta como derrota en el desempate.
- **Se lee antes de bloquear:** la spec decide el precio dentro de la transacción. Los ataques del día se leen justo antes, para no alargar el bloqueo de las dos filas. Dos peleas simultáneas ya podían ver la misma tabla.
- **Sin victorias no hay puesto**, aunque sobren puntos: con `wins === 0` y `faltan <= 2`, el texto es «le basta ganar una», porque cualquier victoria da 2 o más.

## Review Focus

- Seis derrotas (12 puntos) y ninguna victoria: sin puesto, y el texto no promete el podio por puntos (tareas 1 y 4).
- Dos peleas del mismo peleón a la vez contra el primero: un solo +2 y una sola vez en la ficha (tarea 2).
- Una pestaña con la web anterior abierta durante el despliegue: arena, recomendadas y tabla siguen cargando (tarea 3).
- Peleas de antes del despliegue, con `precio` nulo: puntúan por experiencia, sin +2 (tarea 1).
- El de ayer que además es primero hoy, y ya vencido: no se le ve «+2» (tareas 1 y 3).

---

### Task 1: Puntos y precio en el motor

**Files:**
- Modify: `packages/engine/src/tablas.ts`, `packages/engine/src/index.ts`
- Test: `packages/engine/src/tablas.test.ts`

**Interfaces:**
- Consumes: `xpPorPelea(miNivel, nivelRival, gano)`, `xpExtraRivalDelDia(gano, rivalDelDia)` de `brute.ts`.
- Produces:
  - `type Precio = 'primero' | 'podio' | 'ayer'`; `const PUNTOS_PRECIO = 2`
  - `AtaqueDelDia` gana `precio: Precio | null`
  - `FilaTabla` gana `puntos: number` y `bajoAlPrimero: boolean`, y pierde `ventaja`
  - `precioDe(ataques: readonly AtaqueDelDia[], podioAyer: ReadonlySet<string>, quien: { peleon: string; rival: string; gratis: boolean }): Precio | null`
  - `puntosDe(ataques: readonly AtaqueDelDia[], nuevo: AtaqueDelDia): number`, lo que suma ese ataque puesto al final
  - `faltanParaPodio` conserva la firma; devuelve puntos

- [ ] **Step 1: Tests que fallan.** En `ataque()` del test, `precio: null` por defecto. Casos, con sus valores:
  - Una victoria contra −1, 0, +1, +2 y +3 da 2, 3, 4, 5 y 5; una derrota, 1, 2, 2, 2 y 2. Perder la gratis contra uno de tu nivel, 3.
  - `precio: 'podio'` ganando a uno de tu nivel da 5; perdiendo, 2. `precio: null` da 3.
  - Ganar a `x` y luego ganarle o perder otra vez: 0 puntos más, `losses` igual y `quedan` baja. Perder con `x` dos veces y ganarle: 2 + 2 + 3.
  - El séptimo ataque normal no suma; la gratis sí, aunque sea la última.
  - Orden: más puntos; a igualdad, más victorias; menos derrotas; quien llegó antes a su puntuación (también si llegó perdiendo); id.
  - Seis derrotas: `puntos: 12`, `rank: null`.
  - `bajoAlPrimero`: cierto solo si ganó, con `precio: 'primero'` y en un ataque que cuenta.
  - `precioDe`: primero de hoy, `primero`; 2.º o 3.º de hoy, `podio`; solo en el de ayer, `ayer`; primero de hoy y de ayer, `primero`; tramo con dos con puesto, nulo; el del otro tramo también vale; ya vencido hoy, nulo; con el cupo gastado, nulo, y con el cupo gastado pero `gratis`, su precio.
  - `faltanParaPodio`: tercero con 10 y yo con 6, 5; con un solo ataque pendiente y 8 de distancia, nulo (el máximo es 7); a 7, 7; podio con hueco y yo sin victorias, 1; dentro, 0; dos míos por delante, nulo.
- [ ] **Step 2:** `pnpm --filter @camorra/engine exec vitest run src/tablas.test.ts`. Expected: FAIL en los casos nuevos.
- [ ] **Step 3: Implementar.** `tablasDelDia` sigue siendo el único sitio que recorre el día: `puntosDe` y `precioDe` salen de llamarla, no de otra cuenta. El máximo por ataque de `faltanParaPodio` es `xpPorPelea(1, 1 + NIVELES_ARRIBA, true) + PUNTOS_PRECIO`, no un 7 escrito. `faltan` nunca baja de 1 si no está en el podio.
- [ ] **Step 4:** el mismo comando. Expected: PASS. `pnpm typecheck` falla solo en `apps/`: lo cierran las tareas 2 a 4.

### Task 2: Guardar el precio en la pelea

**Files:**
- Modify: `apps/server/prisma/schema.prisma` (`Fight.precio String?`), `apps/server/src/tablas.ts`, `apps/server/src/routes.ts` (POST `/fights`), `packages/shared/src/api.ts` (`startFightResponse`)
- Create: `apps/server/prisma/migrations/<fecha>_precio/migration.sql`
- Test: `apps/server/src/precio.test.ts`

**Interfaces:**
- Consumes: `precioDe`, `puntosDe` (tarea 1); `podioDeAyer()` de `podios.ts`.
- Produces:
  - `tablas.ts`: `ataquesEntre(desde, hasta, db?): Promise<AtaqueDelDia[]>` y `ataquesDeHoy()`; `tablasEntre` pasa a llamarla
  - `shared`: `precioSchema = z.enum(['primero', 'podio', 'ayer'])`; `startFightResponse` gana `puntos: z.number().int().nonnegative().default(0)` y `precio: precioSchema.nullable().default(null)`

- [ ] **Step 1: Tests que fallan** en `precio.test.ts` (patrón de `podios.test.ts`: base real, `simulate` sin tocar; para fijar quién gana, niveles y atributos extremos):
  - Atacar al primero de hoy, con tres con puesto, guarda `precio: 'primero'`, gane o pierda; la respuesta lleva el precio y sus puntos.
  - `xpGained` y la `xp` guardada son las mismas con precio y sin él.
  - Atacar a uno del podio de ayer, primera pelea tras la medianoche: cierra el día y guarda `ayer`.
  - Séptimo ataque normal: `precio: null`, `puntos: 0`, y la experiencia se da igual.
  - Dos peticiones a la vez contra el primero, ganadas las dos: una fila con `primero` y otra con nulo.
- [ ] **Step 2:** `pnpm --filter @camorra/server exec vitest run src/precio.test.ts`. Expected: FAIL, `precio` no existe.
- [ ] **Step 3: Implementar.** `podioDeAyer()` y `ataquesDeHoy()` van en paralelo y **antes** de `$transaction`: el cierre abre la suya, y dentro esperaría otra conexión. Con las filas ya bloqueadas y si el precio no es nulo, se comprueba en `tx` que hoy no le haya ganado ya; si le ganó, nulo. La migración es solo `ALTER TABLE "Fight" ADD COLUMN "precio" TEXT;`, sin valor por defecto ni relleno.
- [ ] **Step 4:** el mismo comando, más `podios.test.ts` y `api.test.ts`. Expected: PASS.

### Task 3: El precio en tabla, arena, recomendadas y ficha

**Files:**
- Modify: `packages/shared/src/api.ts`, `packages/engine/src/recomendadas.ts`, `apps/server/src/{rankings,recomendadas,routes,podios,db}.ts`
- Test: `packages/engine/src/recomendadas.test.ts`, `apps/server/src/{rankings,precio}.test.ts`

**Interfaces:**
- Consumes: `ataquesDeHoy()`, `precioDe`, `FilaTabla.puntos`, `FilaTabla.bajoAlPrimero`.
- Produces, en `shared`, todos con `.default`:
  - `filaTramoSchema`: `puntos` (0) y `bajoAlPrimero` (false)
  - `rivalArenaSchema` y la recomendada: `precio` (null)
  - `bruteProfileSchema`: `vecesPrimero` (0)
- Produces, en el motor: `DatosRecomendadas` gana `conPrecio: readonly { slug: string; level: number; puesto: number | null; propio: boolean }[]`, del más al menos valioso.

- [ ] **Step 1: Tests que fallan.**
  - Motor: con alguien con precio atacable, la tercera recomendada es esa y no la del puesto más cercano; si es propio, está vetado o fuera de nivel, se vuelve al puesto más cercano; `motivo` sigue siendo `puesto`.
  - Servidor: `/api/rankings` da puntos, orden por puntos y `bajoAlPrimero`; `/opponents` da `precio` al primero y nulo tras ganarle; la ficha cuenta sus victorias con `precio: 'primero'` y no sus derrotas ni las defensas.
  - Web anterior: las respuestas nuevas pasan por copias de los esquemas de hoy pegadas en el test, sin error.
- [ ] **Step 2:** correr los tres archivos. Expected: FAIL.
- [ ] **Step 3: Implementar.** Cada ruta lee los ataques del día una sola vez y saca de ahí tablas y precios. `vecesPrimero` va en paralelo con `podiosDe` y usa el índice `[bruteAId, createdAt]`. Una recomendada con precio de ayer y sin puesto hoy viaja con `puesto: null`.
- [ ] **Step 4:** los mismos archivos. Expected: PASS.

### Task 4: La web en puntos

**Files:**
- Modify: `apps/web/src/{competencia,portada,hooks}.ts`, `apps/web/src/{FilaRanking,Cajon,TarjetaRival,Recomendadas,FinCombate}.tsx`, `apps/web/src/pages/{Brute,Arena,DevCombate}.tsx`, `apps/web/src/styles.css`
- Test: `apps/web/src/{competencia,portada}.test.ts`, `e2e/competencia.spec.ts`

**Interfaces:**
- Consumes: los campos de la tarea 3 y `puntos`, `precio` de `startFightResponse`.
- Produces: `textoPuntos(n)`, «1 punto» o «17 puntos»; `textoPrecio(precio): string`; `ResultadoReciente` gana `precio?: Precio | null`.

- [ ] **Step 1: Tests que fallan**, con estos textos:
  - `textoPodio(4)`, «a 4 puntos del podio»; `textoPodio(1)`, «a 1 punto del podio».
  - `situacion` con `wins: 0` y `faltan` 1 o 2: «Le basta ganar una para entrar al podio. Le quedan 7 ataques.»; en corto, «Le basta 1 ganada».
  - `textoPrecio`: `primero`, «+2 puntos, va primero»; `podio`, «+2 puntos, está en el podio»; `ayer`, «+2 puntos, podio de ayer».
  - e2e: con la tabla servida, la fila dice «17 puntos» y «4 ganadas»; tras ganarle a uno con precio, el final dice «+2 puntos en la competencia».
- [ ] **Step 2:** `pnpm --filter @camorra/web exec vitest run src/competencia.test.ts src/portada.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.**
  - **Tabla y cajón:** puntos arriba; debajo, ganadas y nivel. «Bajó al primero» tras el nombre, en la fila y en el cajón. Los puestos libres siguen diciendo «Basta 1 ganada».
  - **Arena y recomendadas:** `textoPrecio` junto a la experiencia, sin sustituirla. La cinta es de ayer y el puesto es de hoy: no se tocan.
  - **Final del combate:** solo si ganaste y hay precio, en línea aparte de la experiencia: «Le ganaste al primero: +2 puntos en la competencia» o «+2 puntos en la competencia por ganarle a uno del podio».
  - **Ficha:** «Bajó al primero 3 veces» junto a los podios; con 0 no sale.
- [ ] **Step 4:** los mismos tests y `pnpm e2e e2e/competencia.spec.ts`. Expected: PASS. Capturas a 360 y 1280 px de competencia, portada, arena, final y ficha, con un nombre de 20 letras que lleve cinta, marca y puntos.

### Task 5: Las reglas y las novedades

**Files:**
- Modify: `apps/web/src/{reglasDelDia,novedades,novedadesVista}.ts`, `apps/web/src/AyudaRanking.tsx`, `apps/web/src/pages/ComoSeJuega.tsx`, `apps/web/.impeccable/surfaces/src-pages-{competencia,comosejuega}-tsx.md`
- Test: `apps/web/src/reglasDelDia.test.ts`, `e2e/reglas.spec.ts`

**Interfaces:**
- Consumes: `puntosDe`, `PUNTOS_PRECIO`.
- Produces: en `EJEMPLO`, `cuenta: boolean` pasa a `puntos: number`, y `TOTAL.victorias` a `TOTAL.puntos`.

- [ ] **Step 1: Test que falla.** El gigante del ejemplo es el primero de hoy (`precio: 'primero'`). `EJEMPLO.map(p => p.puntos)` es `[3, 3, 0, 7, 2, 2, 1, 0]` y `TOTAL` es `{ xp: 22, puntos: 18 }`. La experiencia del gigante sigue siendo 5.
- [ ] **Step 2:** `pnpm --filter @camorra/web exec vitest run src/reglasDelDia.test.ts`. Expected: FAIL.
- [ ] **Step 3: Escribir los textos** (Kevin los lee antes del commit):
  - «Gana el que junte más puntos en el día. Cada pelea te da los mismos puntos que experiencia, también si pierdes.»
  - «Si le ganas a uno del podio de hoy o de ayer, son 2 puntos más. Esos 2 no son experiencia.»
  - «Cuando ya le ganaste a uno, no te da más puntos ese día.»
  - «Tienes que ganar al menos una para salir en la tabla.»
  - Empate: «Va primero el que ganó más peleas. Si siguen iguales, el que perdió menos, y si no, el que llegó antes.»
  - «Si llevas la cinta te van a atacar más, porque ganarte da 2 puntos más.»
  - Novedades: puntos, el +2 y «Bajó al primero», con enlace a `#competencia`.
- [ ] **Step 4:** el test, `novedades.test.ts` y `pnpm e2e e2e/reglas.spec.ts`. Expected: PASS.

### Task 6: Rendimiento y cierre

- [ ] **Step 1: Medir la pelea entera** en la rama base y en esta, misma base con 10.000 peleas repartidas en 30 días y 300 hoy: 200 POST `/fights` seguidos y 10 a la vez; mediana y p95. Script en el scratchpad, menos de un minuto por rama.
  Expected: la mediana sube como mucho 5 ms y el p95 con 10 a la vez no sube más de un 15 %. Si se pasa: los ataques de hoy en memoria, con cada pelea añadida al guardarse.
- [ ] **Step 2: Medir `/api/rankings`, `/opponents` y la ficha** igual. Expected: como mucho 2 ms más de mediana.
- [ ] **Step 3: Todo a la vez:** lint, tipos y tests de los cuatro paquetes; e2e de competencia, reglas, arena, novedades y portada. Expected: sin fallos.
- [ ] **Step 4: Revisión de la rama** con un revisor nuevo, y `ux-reviewer` sobre arena, competencia y final del combate.
- [ ] **Step 5: Enseñar a Kevin** capturas, medidas y textos. El commit, el PR y staging, cuando lo pida.

## Al desplegar

- **Con el día anterior ya cerrado:** si se despliega tras la medianoche y antes de la primera visita, ayer se cerraría con las reglas nuevas. Comprobar antes que `DiaCerrado` tiene la fila de ayer.
- **La tabla de hoy se recalcula en puntos** en ese momento y puede cambiar el orden. Mejor temprano, con pocas peleas, y dicho en las novedades.
- **Pestañas abiertas con la web anterior:** hasta recargar leerán «victorias» donde ya son puntos, y una recomendada del podio de ayer puede salir como «Va null.º hoy».
- **A las dos semanas:** parte de los ataques con precio, peleones que usan los 6 ataques, personas distintas en el podio y creaciones de peleones (spec, «Cómo sabremos si funciona»).
