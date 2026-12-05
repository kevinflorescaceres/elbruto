# Bots chilenos y pestaña «Bots» Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pestaña «Bots» en la Arena, bots con nombres chilenos sin número de nivel (renombrando los 240 de producción) y fuera «tuerto», «manco» y «bizco» del proyecto.

**Architecture:** Las listas y la fórmula de nombres viven en un módulo puro del servidor (`botNames.ts`, no decide reglas de combate). `seed.ts` elige el primer candidato válido para cada bot, reconoce los bots viejos por su nombre antiguo y los renombra en sitio. `/opponents` acepta `?solo=bots`; la Arena pinta dos pestañas.

**Tech Stack:** TypeScript, Fastify, Prisma 7, Zod, React + TanStack Query, vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-bots-chilenos-design.md`

## Global Constraints

- Rama nueva desde `main` actualizado: `feat/bots-chilenos`. No arrastrar los cambios sin commitear de `fix/limite-assets`.
- Nombres (40, en este orden): Choro, Bacán, Seco, Picante, Pillo, Bravo, Terco, Porfiado, Lolo, Cabro, Pirquinero, Pampino, Huaso, Arriero, Guaripola, Patiperro, Pelusa, Chilote, Nortino, Porteño, Sureño, Serrano, Zorro, Chuncho, Cóndor, Quique, Chato, Moreno, Organillero, Chinchinero, Feriante, Lanchero, Afilador, Tiuque, Huemul, Puma, Cachorro, Pancho, Lucho, Toño.
- Apodos (17, en este orden): del Cerro, de la Chimba, del Puerto, de la Vega, del Mapocho, de la Pampa, de la Estación, el Gallo, de Yungay, del Matadero, de Chiloé, del Cajón, de la Quebrada, de Lota, de la Frontera, del Valle, de la Caleta.
- 8 bots por nivel, niveles 1-30. `k = (level - 1) * 8 + i`.
- Textos de interfaz con tildes; comentarios sin tildes.
- Commits de una línea, Conventional Commits en español, sin trailers.
- Tras el cambio, `git grep -niE "tuert|manc[oa]\b|bizc[oa]"` no devuelve nada.

## Review Focus

- Un jugador ya se llama como el candidato de un bot → el bot toma el siguiente apodo; el jugador no se toca (test en Task 2).
- Segunda corrida del seed tras el renombrado → 0 creados, 240 puestos al día, ningún slug cambia (test en Task 2).
- Candidato de más de 24 caracteres («Chinchinero de la Frontera») → se salta (test en Task 1).
- `?solo=` con valor desconocido → 400, no lista vacía ni lista normal (test en Task 3).
- Nivel sin bots (nivel 31+) en la pestaña «Bots» → mensaje de lista vacía, no «Buscando…» eterno (Task 4).

---

### Task 1: Listas y candidatos de nombre de bot

**Files:**
- Create: `apps/server/src/botNames.ts`
- Test: `apps/server/src/botNames.test.ts`

**Interfaces:**
- Produces:
  - `BOT_NOMBRES: readonly string[]` (40), `BOT_APODOS: readonly string[]` (17), `BOTS_POR_NIVEL = 8`, `BOT_NIVEL_MAX = 30`
  - `botCandidato(k: number, intento: number): string` = `` `${BOT_NOMBRES[k % 40]} ${BOT_APODOS[(k + intento) % 17]}` ``
  - `elegirNombreBot(k: number, ocupado: (slug: string) => boolean, valido: (name: string) => boolean): string`: primer `botCandidato(k, n)`, n = 0..16, que cumpla `valido(name) && !ocupado(slugify(name))`; lanza `Error` si ninguno.
  - `esSlugBotAntiguo(slug: string, level: number): boolean` = `slug.endsWith(`-${level}`)`.

Los bots viejos se reconocen por el sufijo de nivel de su slug, no por su nombre: así el código nunca contiene los nombres retirados. Qué bot viejo recibe qué nombre nuevo da igual (todas las caras cambian); lo que importa es conservar id y peleas.

- [ ] **Step 1: Write the failing tests**

```ts
describe('nombres de bot', () => {
  it('40 nombres y 17 apodos, sin repetir', () => {
    expect(new Set(BOT_NOMBRES).size).toBe(40);
    expect(new Set(BOT_APODOS).size).toBe(17);
  });
  it('las 240 combinaciones base son distintas y sin numero', () => {
    const todos = Array.from({ length: 240 }, (_, k) => botCandidato(k, 0));
    expect(new Set(todos).size).toBe(240);
    for (const n of todos) expect(n).not.toMatch(/\d/);
  });
  it('formula', () => {
    expect(botCandidato(0, 0)).toBe('Choro del Cerro');
    expect(botCandidato(41, 0)).toBe('Bacán el Gallo');
    expect(botCandidato(0, 1)).toBe('Choro de la Chimba');
  });
  it('salta un nombre demasiado largo', () => {
    const k = Array.from({ length: 240 }, (_, x) => x).find((x) => botCandidato(x, 0).length > 24)!;
    expect(elegirNombreBot(k, () => false, (n) => n.length <= 24).length).toBeLessThanOrEqual(24);
  });
  it('salta un slug ocupado', () => {
    expect(elegirNombreBot(0, (s) => s === 'choro-del-cerro', () => true)).toBe('Choro de la Chimba');
  });
  it('lanza si no queda ninguno', () => {
    expect(() => elegirNombreBot(0, () => true, () => true)).toThrow();
  });
  it('reconoce un slug de bot antiguo', () => {
    expect(esSlugBotAntiguo('zurdo-de-la-cava-3', 3)).toBe(true);
    expect(esSlugBotAntiguo('choro-del-cerro', 3)).toBe(false);
  });
});
```

- [ ] **Step 2:** `pnpm --filter @camorra/server test src/botNames.test.ts` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar `botNames.ts` con las listas de Global Constraints. `slugify` de `@camorra/engine`.
- [ ] **Step 4:** Mismo comando → PASS.
- [ ] **Step 5:** Commit `feat(server): nombres chilenos para los bots, sin numero de nivel`.

### Task 2: Seed que asigna nombres nuevos y renombra los bots viejos

**Files:**
- Modify: `apps/server/src/seed.ts` (sacar `NOMBRES`/`APODOS`, exportar `sembrarBots`, conservar el `await main()` solo al ejecutarse como script)
- Test: `apps/server/src/seed.test.ts` (integración contra `camorra_test`, mismo patrón que `api.test.ts`)

**Interfaces:**
- Consumes: Task 1 (`botCandidato`, `elegirNombreBot`, `esSlugBotAntiguo`, constantes); `checkName` de `./names.js`; `nameSchema` de `@camorra/shared`.
- Produces: `sembrarBots(opciones?: { niveles?: number; enSeco?: boolean }): Promise<{ creados: number; renombrados: number; actualizados: number; cambios: { de: string; a: string }[] }>`. `niveles` (por defecto 30) existe para que el test no cree 240 bots con `growBot` (lento); `enSeco` no escribe y devuelve los cambios. CLI: `pnpm seed -- --en-seco` imprime los `cambios`.

Algoritmo por nivel `level` e índice `i` (k = (level-1)*8+i):
1. `ocupados` = slugs de todas las filas `isBot: false` + slugs ya asignados en esta corrida.
2. `valido(name)` = `nameSchema.safeParse(name).success && checkName(name).ok`.
3. `name = elegirNombreBot(k, s => ocupados.has(s), valido)`; brute = `growBot(createBrute(name, botGender(slugify(name))), level, mulberry32(hashString(`bot:${slug}`)))`.
4. Fila destino: la que ya tiene ese slug y es bot → update de reglas. Si no, el `i`-ésimo bot viejo del nivel (filas `isBot` con `esSlugBotAntiguo(slug, level)`, ordenadas por slug) → update de nombre, slug, apariencia y reglas. Si no hay, create.
5. Si el slug nuevo existe y no es bot, no puede pasar (está en `ocupados`).

- [ ] **Step 1: Write the failing tests**

```ts
it('crea bots con nombre sin numero de nivel', async () => {
  const r = await sembrarBots({ niveles: 1 });
  expect(r.creados).toBe(8);
  const bots = await prisma.brute.findMany({ where: { isBot: true } });
  expect(bots.map((b) => b.name)).toContain('Choro del Cerro');
  for (const b of bots) expect(b.name).not.toMatch(/\d/);
});
it('renombra los bots viejos conservando id y peleas', async () => {
  const viejo = await prisma.brute.create({ data: { ...botMinimo, name: 'Zurdo de la Cava 1', slug: 'zurdo-de-la-cava-1', level: 1 } });
  // una pelea contra el: crear un jugador y una Fight minima que lo referencie
  const r = await sembrarBots({ niveles: 1 });
  expect(r.renombrados).toBe(1);
  expect(r.creados).toBe(7);
  const fila = await prisma.brute.findUniqueOrThrow({ where: { id: viejo.id } });
  expect(fila.slug).not.toBe('zurdo-de-la-cava-1');
  expect(await prisma.fight.count({ where: { OR: [{ bruteAId: viejo.id }, { bruteBId: viejo.id }] } })).toBe(1);
});
it('un jugador con el nombre de un bot se queda con el; el bot toma otro apodo', async () => {
  await crearJugador('Choro del Cerro');
  await sembrarBots({ niveles: 1 });
  const choros = await prisma.brute.findMany({ where: { name: { startsWith: 'Choro' }, isBot: true } });
  expect(choros.map((c) => c.name)).toEqual(['Choro de la Chimba']);
});
it('es idempotente', async () => {
  await sembrarBots({ niveles: 1 });
  const antes = (await prisma.brute.findMany({ orderBy: { id: 'asc' } })).map((b) => b.slug);
  const r = await sembrarBots({ niveles: 1 });
  expect(r).toMatchObject({ creados: 0, renombrados: 0, actualizados: 8 });
  expect((await prisma.brute.findMany({ orderBy: { id: 'asc' } })).map((b) => b.slug)).toEqual(antes);
});
it('en seco no escribe', async () => {
  const r = await sembrarBots({ niveles: 1, enSeco: true });
  expect(r.cambios).toHaveLength(8);
  expect(await prisma.brute.count()).toBe(0);
});
```

`botMinimo`/`crearJugador`: reutilizar los helpers de `testing.ts` si los hay; si no, inline con los campos del ejemplo `Bot Estorbo` de `api.test.ts:231`.

- [ ] **Step 2:** `pnpm --filter @camorra/server test src/seed.test.ts` → FAIL.
- [ ] **Step 3:** Implementar. El `main` del script: `if (import.meta.url === pathToFileURL(process.argv[1]!).href)` → corre `sembrarBots({ enSeco: process.argv.includes('--en-seco') })`, imprime `bots: X creados, Y renombrados, Z puestos al dia` y, en seco, cada `de -> a`.
- [ ] **Step 4:** Mismo comando → PASS. Además `pnpm seed -- --en-seco` contra la base de desarrollo lista 240 cambios sin escribir.
- [ ] **Step 5:** Commit `feat(server): el seed renombra los bots viejos a nombres chilenos`.

### Task 3: `/opponents?solo=bots`

**Files:**
- Modify: `packages/shared/src/api.ts:174` (añadir `opponentsQuery = z.object({ solo: z.literal('bots').optional() })`)
- Modify: `apps/server/src/routes.ts:349-377`
- Modify: `apps/web/src/api.ts:70` → `opponents: (slug: string, soloBots = false) => call(opponentsSchema, `/brutes/${slug}/opponents${soloBots ? '?solo=bots' : ''}`)`
- Test: `apps/server/src/api.test.ts` (junto a los tests de `/opponents`, ~línea 200)

**Interfaces:**
- Produces: `GET /api/brutes/:slug/opponents?solo=bots` → `{ opponents: BruteProfile[] }` con hasta 6 bots de nivel ±1, al azar. Sin parámetro, la consulta actual sin cambios. `api.opponents(slug, soloBots?)`.

- [ ] **Step 1: Write the failing tests**

```ts
it('solo=bots devuelve solo bots aunque haya jugadores', async () => {
  const mine = await newFighter('cazabots');
  for (let i = 0; i < 6; i++) await newFighter(`humano${i}`);
  for (let i = 0; i < 3; i++) await prisma.brute.create({ data: { ...botEstorbo(i) } });
  const res = await mine.browser.call('GET', `/api/brutes/${mine.slug}/opponents?solo=bots`);
  expect(res.status).toBe(200);
  expect(res.body.opponents).toHaveLength(3);
  expect(res.body.opponents.every((o: any) => o.isBot)).toBe(true);
});
it('solo con otro valor es 400', async () => {
  const mine = await newFighter('raro');
  expect((await mine.browser.call('GET', `/api/brutes/${mine.slug}/opponents?solo=gente`)).status).toBe(400);
});
```

(`botEstorbo(i)`: extraer el objeto de `api.test.ts:231-241` a un helper del archivo y reutilizarlo en el test existente.)

- [ ] **Step 2:** `pnpm --filter @camorra/server test src/api.test.ts -t solo` → FAIL.
- [ ] **Step 3:** En la ruta, `const { solo } = opponentsQuery.parse(request.query)`; si `solo === 'bots'`, la misma SQL con `AND "isBot" = true` y `ORDER BY random()`. Comprobar que un `ZodError` ya se traduce a 400 en `app.ts` (los otros `parse` de params lo hacen).
- [ ] **Step 4:** Mismo comando → PASS; `pnpm typecheck`.
- [ ] **Step 5:** Commit `feat(server): rivales solo bots con ?solo=bots`.

### Task 4: Pestañas «Rivales | Bots» en la Arena

**Files:**
- Modify: `apps/web/src/pages/Arena.tsx`
- Modify: `apps/web/src/styles.css` (estilo de las pestañas con tokens existentes; si se crea un patrón visual nuevo, reflejarlo en `apps/web/DESIGN.md` y `.impeccable/design-full.md`)

**Interfaces:**
- Consumes: Task 3 `api.opponents(slug, soloBots)`.

Comportamiento:
- Estado `const [soloBots, setSoloBots] = useState(false)`; `queryKey: ['opponents', slug, soloBots]`; al cambiar de pestaña, `setElegido(null)`.
- Dos botones con `role="tab"` / `aria-selected` dentro de `role="tablist"`, textos «Rivales» y «Bots».
- Bajada de la cabecera según pestaña: «Gente de tu nivel, más o menos. Elige y ya no hay vuelta atrás.» / «Bots de tu nivel, para entrenar. Cuenta como cualquier pelea.»
- Lista vacía (data con 0 rivales): `<p className="apagado">Nadie de tu nivel por aquí.</p>`.
- Sin ruta nueva (no toca `RUTAS`).

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** `pnpm typecheck && pnpm lint`.
- [ ] **Step 3:** `pnpm e2e` → PASS (la Arena sigue funcionando con la pestaña por defecto).
- [ ] **Step 4:** Verificar a mano con `pnpm dev` (base de desarrollo con `pnpm seed`): pestaña Bots muestra bots, pelear con uno lleva al combate. Luego `ux-reviewer` sobre la Arena en móvil y escritorio.
- [ ] **Step 5:** Commit `feat(web): pestaña de bots en la arena`.

### Task 5: Fuera tuerto, manco y bizco; og.png

**Files:**
- Modify: `apps/web/src/art/preview.ts:175-188,660-667`, `apps/web/src/art/art.test.ts:437-442,587`, `packages/engine/src/apariencia.test.ts:12,16,18,20`, `packages/engine/src/bots.test.ts:12-14`, `packages/engine/src/brute.test.ts:52`, `apps/web/src/pages/DevCombate.tsx:25`, `apps/server/src/api.test.ts:54-57`
- Modify: `apps/web/public/og.png` (regenerada)

Sustituciones (nombres de muestra, no de bots):
- `'Tuerto del Arrabal'` → `'Huaso del Arrabal'` en todos los sitios (preview, art.test, apariencia.test, og).
- `'Bizco de Santa Cruz'` → `'Lolo de Santa Cruz'`; `'Manco de la Cava'` → `'Pillo de la Cava'`; `'Rufo el Tuerto'` → `'Rufo el Choro'`.
- `bots.test.ts`: `'Tuerto de la Cava 7'` → `'Pillo de la Cava 7'`. `brute.test.ts`: `'  El Ñoño  Tuerto '` → `'  El Ñoño  Choro '`, esperado `'el-nono-choro'`. `api.test.ts`: `'Chirlo Tuerto'`/`'chirlo tuerto'` → `'Chirlo Choro'`/`'chirlo choro'`.
- `DevCombate.tsx` `NOMBRES` → `['Huaso', 'Zurda', 'Chirlo', 'Mellada', 'Rengo', 'Lola', 'Pelón', 'Pilla']`.
- `apariencia.test.ts` es una captura de regresión: los valores esperados de las filas cambiadas se recalculan con el código actual (`createBrute(nombre).appearance`), no se inventan. Las demás filas no se tocan.

- [ ] **Step 1:** Aplicar sustituciones y recalcular las 4 filas de `CARAS`.
- [ ] **Step 2:** `pnpm test` (raíz) y `pnpm --filter @camorra/server test` → PASS.
- [ ] **Step 3:** `git grep -niE "tuert|manc[oa]\b|bizc[oa]"` → vacío (salvo `docs/superpowers/` de este cambio; si molesta, reformular ahí).
- [ ] **Step 4:** `pnpm --filter @camorra/web art <scratchpad>` y rasterizar `og.svg` en Chromium a 1200×630 con las fuentes de `index.html` tras `document.fonts.ready` (`.claude/rules/arte.md`); sustituir `apps/web/public/og.png`. Enseñar la imagen a Kevin antes del commit.
- [ ] **Step 5:** Commit `chore: fuera los apodos de defectos fisicos de las muestras y og.png`.

### Task 6: Producción (solo con permiso de Kevin en ese momento)

- [ ] PR con las 5 tareas; Kevin mergea.
- [ ] Desplegar con la skill `desplegar` (main lleva además #53/#55/#56: ojo a `resend-pendiente`).
- [ ] `kamal app exec --reuse "pnpm --filter @camorra/server seed -- --en-seco"` → revisar que sean 240 cambios y ningún choque raro; luego sin `--en-seco`. Esperado: `0 creados, 240 renombrados, 0 puestos al dia`.
- [ ] Entrada de novedades si Kevin la quiere.
