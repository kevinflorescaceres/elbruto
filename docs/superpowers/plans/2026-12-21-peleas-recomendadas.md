# Selector de peleón y peleas recomendadas (portada, PR 2): plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que «A pelear» hable del peleón que elijas y te ofrezca hasta tres rivales, cada uno con su motivo, a un toque de la pelea.

**Architecture:** el motor decide qué rivales salen con una función pura; el servidor junta los datos y sirve `GET /api/brutes/:slug/recomendadas`, que sustituye a `/rival-del-dia`. En la web, el selector y las recomendadas van en archivos propios y `RivalDelDia.tsx` desaparece. Sin migraciones ni cambios de combate: `ENGINE_VERSION` no sube.

**Tech Stack:** Fastify, Prisma, Zod, React 19, TanStack Query, CSS propio, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-21-portada-veterano-design.md`, §3 y «PR 2».

## Global Constraints

- Hasta tres, sin repetir rival, en este orden: «Gratis hoy», «Revancha», «Va N.º hoy». Las que no existan no se rellenan.
- Sin peleas, solo la gratis, si no la ha usado. Con una mejora pendiente, ninguna.
- Selector solo con dos o más peleones: nombre y peleas que le quedan, o «mejora lista». Empieza en el de `peleonDeHoy`. Sustituye a la segunda tarjeta.
- Las recomendadas van antes que la tarjeta en el móvil y a su izquierda en el escritorio, en dos columnas.
- Cada peleón del selector lleva su busto. En el móvil el selector se desliza; en el escritorio salta de línea.
- Entre las recomendadas, solo el botón de la gratis es `principal`.
- Un toque pelea. Ni frases ni subtítulos: el motivo es una etiqueta.
- El oro y la madera, solo para la gratis. Variables de `:root`; único corte, 48rem; toque mínimo `--toque`.
- Textos de la interfaz con tildes; comentarios del código sin ellas. El servidor no contiene reglas de juego.
- Editar con Edit/Write. **No commitear ni pushear: lo pide Kevin.**

## Decisiones que el spec deja abiertas

- **Revancha:** cuenta la última pelea con cada rival, atacara quien atacara. Si la última la ganaste, ya está cobrada. Se miran las 50 últimas peleas del peleón. Si perdiste la gratis contra el rival del día, vuelve a salir como «Revancha».
- **«No sale ya en Mientras no estabas»:** la web manda en `?excluir=` a los rivales que ya tienen ahí botón de «Revancha» para ese peleón. No salen como «Revancha» ni como «Va N.º hoy». La gratis no se excluye nunca.
- **«Va N.º hoy»:** el más cercano por encima con alguna victoria, no el primero de la tabla: ganarle te acerca a su puesto, y no manda a todo el mundo contra el líder. Si tu peleón no está en la tabla, el último de los que tienen victorias y puede atacar.
- **Al volver de una pelea** sigue elegido el mismo peleón mientras tenga algo que hacer; si no, el de `peleonDeHoy`. Dura lo que la pestaña sin recargar.
- **`vencioRival`:** la web deja de exigirlo, pero el servidor manda `false` fijo un despliegue más, porque las pestañas abiertas con la web anterior fallan sin él. Se quita la subconsulta.
- **`/rival-del-dia` se borra:** en una pestaña vieja la tarjeta desaparece sin error.

## Cambios durante la implementación

- «Ver los N» es un botón fijo junto al selector: el enlace de debajo de la tarjeta no se veía. En el escritorio salen ocho peleones y el elegido, primero los que tienen algo que hacer.
- Los tres botones dicen «Retar»: el motivo ya está en la etiqueta.
- Con una pelea arrancando se apagan los demás botones de pelear y el selector (`usePeleando`).
- `peleas` lleva `propio`, y el rival del día guardado se descarta si ya es tuyo: retarlo daba error.
- `excluir` solo lleva los tres ataques a la vista. Las recomendadas esperan también a `/api/hoy`, que puede cambiar a quién le toca.
- «Te queda una gratis» solo si ninguno puede pelear. Con una mejora pendiente no hay frase: la tarjeta ya lo dice.
- Si al volver nadie puede pelear, se queda el último visto: le puede faltar la gratis.

## Review Focus

1. Dos peleones, uno sin peleas y otro con ellas: al elegir el agotado, ni «Mañana, más» ni «hazte otro» (tarea 3).
2. Cambiar de peleón con las recomendadas cargando: nunca se ven, ni se pueden tocar, las del anterior (tarea 4).
3. El rival del día es además quien te ganó y va por encima: sale una vez, como «Gratis hoy» (tarea 1).
4. Enlace de recuperación sin guardar: no hay recomendadas ni el título promete una gratis (tarea 4).
5. Catorce peleones y nombres de 24 letras a 320 px: el selector se desliza dentro de su caja, sin desborde de la página, con el elegido a la vista (tarea 4).

## Preparación

Hecho: worktree `../elbruto-recomendadas`, rama `feat/peleas-recomendadas` desde `main` (4d75134), dependencias instaladas. Tests con base propia (`camorra_e2e_recomendadas`) y `E2E_PORT=3215`. Anotar el JS inicial comprimido de `pnpm --filter @camorra/web build`.

---

### Task 1: motor, quién sale recomendado

**Files:** Create `packages/engine/src/recomendadas.ts`, `packages/engine/src/recomendadas.test.ts`. Modify `packages/engine/src/index.ts`.

**Interfaces — Produces:**

```ts
export const RECOMENDADAS_PELEAS = 50;
export type MotivoRecomendada = 'gratis' | 'revancha' | 'puesto';
export interface Recomendada { slug: string; motivo: MotivoRecomendada; /** Solo con motivo `puesto`. */ puesto: number | null }
export interface DatosRecomendadas {
  slug: string;
  nivel: number;
  quedanPeleas: boolean;
  mejoraPendiente: boolean;
  /** Su rival del dia, si aun no uso la gratis. */
  gratis: string | null;
  /** De la mas reciente a la mas antigua. */
  peleas: readonly { rival: string; nivelRival: number; gano: boolean }[];
  /** La tabla del dia en orden de puesto. `propio`: del mismo guardian. */
  tabla: readonly { slug: string; level: number; rank: number; wins: number; propio: boolean }[];
  excluir: readonly string[];
}
export function elegirRecomendadas(datos: DatosRecomendadas): Recomendada[];
```

- [ ] **Step 1: Tests que fallan**, con un ayudante `elegir(extra)` sobre un peleón `yo` de nivel 5 con peleas:
  - `las tres, en orden`: gratis `g`, perdió con `r`, `p` va 2.º y `yo` 3.º → `[{g,'gratis',null},{r,'revancha',null},{p,'puesto',2}]`.
  - `sin datos, ninguna` → `[]`.
  - `sin peleas, solo la gratis`; `con mejora pendiente, ninguna`, aunque haya gratis.
  - `el mismo rival sale una vez`: `g` es gratis, le ganó y va por encima → solo la gratis.
  - `la revancha es la ultima con cada uno`: `[gano a r, perdio con r, perdio con s]` → `s`.
  - `revancha y puesto respetan el rango`: rivales de nivel 3 y 9 no salen; 4 y 8, sí.
  - `puesto, el mas cercano por encima`: tabla `a` 1.º, `b` 2.º, `yo` 3.º, `c` 4.º → `b`; si `b` es `propio`, `a`.
  - `fuera de la tabla, el ultimo con victorias`: `a` 1.º (3), `b` 2.º (1), `c` 3.º (0) → `b`.
  - `excluir quita revancha y puesto, no la gratis`.
- [ ] **Step 2:** `pnpm --filter @camorra/engine exec vitest run src/recomendadas.test.ts`. Esperado: FAIL, no existe el módulo.
- [ ] **Step 3:** Implementar `elegirRecomendadas` con `puedeAtacar`, y exportarla en `index.ts`.
- [ ] **Step 4:** Repetir el comando. Esperado: PASS.

### Task 2: servidor, `GET /api/brutes/:slug/recomendadas`

**Files:** Modify `packages/shared/src/api.ts`, `apps/server/src/hoy.ts`, `apps/server/src/app.ts`, `apps/server/src/api.test.ts`. Rename `apps/server/src/rivalDelDia.ts` → `recomendadas.ts` (`registerRecomendadas`).

**Interfaces — Produces:**

```ts
export const recomendadasQuery; // { excluir }, el mismo campo que opponentsQuery, sacado a una constante
export const recomendadasSchema = z.object({
  recomendadas: z.array(z.object({
    motivo: z.enum(['gratis', 'revancha', 'puesto']),
    rival: bruteProfileSchema,
    puesto: z.number().int().positive().nullable(),
  })).max(3),
});
export type Recomendadas = z.infer<typeof recomendadasSchema>;
```

- Se borran `rivalDelDiaSchema` y `RivalDelDia`. `filaHoySchema.vencioRival` pasa a `z.boolean().optional()`.
- `rivalDeHoy(row): Promise<string | null>` (interna) conserva lo de ahora: reutiliza el guardado si sigue en rango; si no, elige y guarda. Guardarlo es lo que hace gratis la pelea en `POST /fights`. No se llama con una mejora pendiente ni con la gratis usada.

- [ ] **Step 1: Tests que fallan.** Pasar los de `rival del dia` a la ruta nueva, con un ayudante `gratisDe(yo)` que devuelve el slug con motivo `gratis` o `undefined`; fuera las comprobaciones de `vencido` y `vencioRival: true`. Añadir:
  - `las tres con su motivo, y pelear contra la gratis no gasta`.
  - `perder la gratis la convierte en revancha`.
  - `excluir saca a ese rival de la revancha`.
  - `otro peleon mio por encima no sale`.
  - `solo el dueño` → 403.
- [ ] **Step 2:** `pnpm --filter @camorra/server exec vitest run src/api.test.ts -t "recomendadas"`. Esperado: FAIL con 404.
- [ ] **Step 3:** Implementar la ruta: `loadOwnBrute`, luego en paralelo `gratisUsadaHoy`, las `RECOMENDADAS_PELEAS` últimas peleas de los dos lados y `tablaDelDia()`; `elegirRecomendadas`; y los perfiles en una sola consulta, conservando el orden. Quitar la subconsulta de `vencioRival` en `hoy.ts`.
- [ ] **Step 4:** Repetir con el archivo entero. Esperado: PASS.

### Task 3: web, a quién le toca

**Files:** Modify `apps/web/src/portada.ts`, `apps/web/src/portada.test.ts`, `apps/web/src/recibidas.ts`, `apps/web/src/recibidas.test.ts`.

**Interfaces — Produces:**

```ts
export function turnoDe(brute: BruteProfile): Turno;              // la usa tambien peleonDeHoy
/** El elegido a mano, si sigue siendo mio; si no, el recordado con algo que hacer; si no, peleonDeHoy. */
export function turnoElegido(brutes: BruteProfile[], elegido: string | null, recordado: string | null, preferido?: string): Turno | null;
export function textoSelector(brute: BruteProfile): string;       // 'mejora lista' | 'sin peleas' | '1 pelea' | '5 peleas'
export function tituloPelear(quedaGratis: boolean, nadiePuede: boolean): string;
export function textoMotivo(r: Recomendadas['recomendadas'][number]): string; // 'Gratis hoy' | 'Revancha' | 'Va 2.º hoy'
// recibidas.ts
export function rivalesConRevancha(peleas: PeleaRecibida[], brutes: BruteProfile[], slug: string): string[];
```

Se borra `otroDeHoy` con sus tests.

- [ ] **Step 1: Tests que fallan:** los textos exactos de arriba; `tituloPelear`: `(true, _)` «Te queda una gratis», `(false, true)` «Mañana, más», `(false, false)` «A pelear»; `turnoElegido` con el elegido agotado (lo respeta), el recordado agotado (cae en `peleonDeHoy`) y un elegido que ya no existe; `rivalesConRevancha` solo los del peleón pedido.
- [ ] **Step 2:** `pnpm --filter @camorra/web exec vitest run src/portada.test.ts src/recibidas.test.ts`. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Repetir. Esperado: PASS.

### Task 4: web, selector y recomendadas en pantalla

**Files:** Create `apps/web/src/SelectorPeleon.tsx`, `apps/web/src/Recomendadas.tsx`, `e2e/portada-pelear.spec.ts`. Modify `PortadaDiaria.tsx`, `api.ts`, `hooks.ts`, `styles.css` (en `apps/web/src`), `e2e/mis-peleones.spec.ts`. Delete `apps/web/src/RivalDelDia.tsx` y el CSS `.rival-dia*`.

**Interfaces:**
- `SelectorPeleon({ brutes, elegido, alElegir })`: grupo de radios, «Elige peleón»; con el busto de cada uno y una marca si tiene la mejora lista. En el móvil, una fila que se desliza dentro de su caja, con el elegido a la vista al entrar; en el escritorio, varias líneas.
- `useRecomendadas(slug, excluir)`: clave `['recomendadas', slug, excluir]`, sin datos del peleón anterior al cambiar. Espera a que la consulta de ataques termine, bien o mal. Con candado activo no pide y da una lista vacía.
- `Recomendadas({ brute, lista })`: con `key={brute.slug}`; todos los botones se apagan mientras una pelea arranca. El botón dice «Retar», «Retar gratis» o «Revancha», y su nombre accesible lleva el del rival.
- `hooks.ts` y `useRenovarAlCierre` invalidan `recomendadas` en vez de `rival`.

Boceto, móvil (izquierda) y escritorio (derecha):

```
A pelear        |||| 4 días        A pelear                                  |||| 4 días seguidos
(☺ Rosa 5 peleas)(☺ Tito mejora…   (☺ Rosa 5 peleas)(☺ Tito mejora lista)
[☺ Gratis hoy  Paco  Retar gratis] [☺ Gratis hoy  Paco  N.4  Retar gratis] [ tarjeta de Rosa  ]
[☺ Revancha    Lola      Revancha] [☺ Revancha    Lola  N.5      Revancha] [ Buscar pelea     ]
[☺ Va 2.º hoy  Beto         Retar] [☺ Va 2.º hoy  Beto  N.6         Retar] [ Pelea al azar    ]
[ tarjeta de Rosa: Buscar pelea ]
```

Sin recomendadas, la tarjeta va a todo el ancho. «Mañana, más» y la invitación a hacerse otro salen solo si ninguno puede pelear ni tiene mejora.

- [ ] **Step 1: E2E que falla** (`portada-pelear.spec.ts`), con dos peleones: hay una sola `.peleon-propio`; elegir el otro cambia la tarjeta y las recomendadas; tocar una lleva a `/fight/`; al volver sigue elegido el mismo; con uno solo no hay selector; con uno agotado y el otro no, no sale «Mañana, más». Con las respuestas retrasadas, al cambiar no quedan botones del anterior. En `mis-peleones.spec.ts`: una tarjeta en vez de dos, y con 14 peleones no hay desborde a 320 px.
- [ ] **Step 2:** `E2E_PORT=3215 pnpm e2e e2e/portada-pelear.spec.ts`, con `TEST_DATABASE_URL` de la base propia. Esperado: FAIL.
- [ ] **Step 3:** Implementar componentes y estilos.
- [ ] **Step 4:** Los dos specs. Esperado: PASS.

### Task 5: novedades, brief y comprobación en pantalla

**Files:** Modify `apps/web/src/novedades.ts`, `apps/web/.impeccable/surfaces/src-pages-home-tsx.md`.

- [ ] **Step 1:** Novedad tipo `nuevo`, sujeto «Peleas recomendadas», en la entrada 2026-12-21, que aún no se ha publicado (último release, v2026.12.20): «la portada te propone hasta tres rivales, a un toque: el gratis de hoy, uno que te debe la revancha y uno que va por delante en la tabla. Si tienes varios peleones, eliges arriba con cuál sales.» Si al desplegar ya es otro día, fecha nueva y `ULTIMA_NOVEDAD`. En el brief, el apartado del veterano.
- [ ] **Step 2:** `pnpm check`. Esperado: verde.
- [ ] **Step 3:** Un solo script de capturas a 320, 390 y 1280 px con datos simulados: tres, una y ninguna recomendada; uno, dos y catorce peleones; sin peleas con y sin gratis; mejora pendiente; enlace sin guardar; nombres de 24 letras.
- [ ] **Step 4:** `ux-reviewer` sobre «A pelear» a 390 y 1280 px, y corregir lo que encuentre.
- [ ] **Step 5:** Comparar el JS inicial con el anotado: como mucho 2 kB más comprimidos.
- [ ] **Step 6:** Enseñar las capturas a Kevin. El commit, el push y el PR, cuando los pida.
