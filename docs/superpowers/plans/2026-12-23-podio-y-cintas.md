# Podio guardado y cintas (PR 1 de los premios): plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** guardar los tres primeros de cada tramo al cerrar el día y premiarlos con una cinta al día siguiente, «Ayer ganó X» y sus podios en la ficha.

**Architecture:** el día se cierra en la primera lectura tras la medianoche, sin tarea programada: insertar la fila de `DiaCerrado` hace de cerrojo y en la misma transacción se escriben los `Podio`. El orden sigue siendo el de `tablasDelDia`, con las reglas de hoy. La cinta viaja como un campo más en la ficha, la arena y las tablas.

**Tech Stack:** TypeScript, Fastify, Prisma 7, Zod, React, TanStack Query, Vitest, Playwright. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-23-premios-competencia-design.md` (entrega 1). Puntos, precio, «Bajó al primero» y la ayuda nueva son del PR 2.

## Global Constraints

- Worktree `/home/lenovoloq0/code/elbruto-premios`, rama `feat/premios-competencia`, desde `origin/main` (9c6ea6b). No tiene `node_modules`: `pnpm install` y `prisma generate` antes de empezar.
- **No commitear hasta que Kevin lo pida:** las tareas acaban en una comprobación. Commit previsto: `feat: cintas para el podio de ayer y podios en la ficha`. Una línea, sin atribución.
- Base propia, `camorra_e2e_premios`, con `TEST_DATABASE_URL`: `camorra_test` tiene una migración de otra rama. Si `psql` no conecta, `sudo service postgresql start` lo lanza Kevin. Siempre `psql -w` y `PGCONNECT_TIMEOUT`, para que no espere una clave.
- El servidor no contiene reglas: qué puesto da qué cinta está en el motor. `ENGINE_VERSION` no cambia.
- Campos nuevos de la API con `.default(...)` en Zod: las pestañas con la web anterior y las respuestas viejas siguen valiendo.
- La cinta no da ninguna ventaja en combate ni en experiencia.
- Textos del jugador con tildes; comentarios del código sin ellas. Editar con Edit/Write. Colores y medidas, de variables de `:root`.
- Migración con prefijo de `date -u +%Y%m%d%H%M%S`.
- Comandos lentos, en paralelo cuando no compartan base de datos.

## Review Focus

- Dos visitas a la vez justo tras la medianoche: un solo podio, sin error 500 en ninguna (tarea 2).
- Varios días sin visitas: se cierran todos, y la cinta es solo la de ayer, no la del último día con podio (tarea 2).
- El ganador de ayer borró su peleón: la página carga, sin «Ayer ganó» y sin subir al segundo de puesto (tarea 3).
- Un rival con cinta de ayer y puesto de hoy: se leen las dos cosas y no se confunden, a 360 px y con lector de pantalla (tarea 4).
- El día del despliegue no hay podio de ayer: no queda ningún hueco ni texto a medias (tareas 2 y 4).

---

### Task 1: Tablas de datos y cinta de cada puesto

**Files:**
- Modify: `apps/server/prisma/schema.prisma`, `packages/engine/src/tablas.ts`, `apps/server/src/testing.ts` (`TRUNCATE_ALL`)
- Create: `apps/server/prisma/migrations/<fecha>_podios/migration.sql`
- Test: `packages/engine/src/tablas.test.ts`

**Interfaces:**
- Produces: `type Cinta = 'oro' | 'plata' | 'bronce'`; `cintaDePuesto(puesto: number): Cinta | null`; modelos `Podio` y `DiaCerrado`.

- [ ] **Step 1: Prueba que falla**

```ts
it('la cinta de cada puesto del podio', () => {
  expect([1, 2, 3, 4].map(cintaDePuesto)).toEqual(['oro', 'plata', 'bronce', null]);
});
```

- [ ] **Step 2:** `pnpm --filter @camorra/engine exec vitest run src/tablas.test.ts`. Falla: `cintaDePuesto` no existe.
- [ ] **Step 3:** implementar `cintaDePuesto` y repetir. Pasa.
- [ ] **Step 4: Esquema**

```prisma
/// Los tres primeros de cada tramo, guardados al cerrar el dia.
model Podio {
  /// Dia de juego, "YYYY-MM-DD".
  dia     String
  /// TramoId del motor.
  tramo   String
  puesto  Int
  bruteId String
  brute   Brute  @relation(fields: [bruteId], references: [id], onDelete: Cascade)

  @@id([dia, tramo, puesto])
  @@index([bruteId])
}

/// Los dias ya cerrados, tambien los que no dejaron podio.
model DiaCerrado {
  dia       String   @id
  cerradoEn DateTime @default(now())
}
```

  En `Brute`, `podios Podio[]`. El spec preveía guardar los puntos: aquí no, porque nadie los enseña y salen de `Fight`.
- [ ] **Step 5:** crear la base, generar la migración, aplicarla y añadir `"Podio", "DiaCerrado"` a `TRUNCATE_ALL`. Comprobar: `prisma migrate status` dice que está al día y el SQL solo crea las dos tablas, sus índices y la clave foránea.

### Task 2: Cierre del día

**Files:**
- Modify: `apps/server/src/rankings.ts`, `apps/server/src/db.ts`
- Create: `apps/server/src/podios.ts`
- Test: `apps/server/src/podios.test.ts`

**Interfaces:**
- Consumes: `cintaDePuesto`, `tablasDelDia`, `PODIO`.
- Produces:
  - `db.ts`: `limitesDelDia(dia: string): { desde: Date; hasta: Date }`, con `inicioDelDia` y `nextReset` del mediodía de ese día; `diaSiguiente(dia: string): string`.
  - `rankings.ts`: `tablasEntre(desde: Date, hasta: Date, db?: Pick<Prisma.TransactionClient, '$queryRaw'>): Promise<Tablas>`; `tablasDeHoy()` pasa a usarla.
  - `podios.ts`: `cerrarDias(now?: Date): Promise<void>`; `podioDeAyer(now?: Date): Promise<PuestoDeAyer[]>`, con `interface PuestoDeAyer { tramo: TramoId; puesto: number; bruteId: string }`, que cierra antes de leer; `cintasDeAyer(now?: Date): Promise<Map<string, Cinta>>`, por id; `podiosDe(bruteId: string): Promise<Record<Cinta, number>>`.

- [ ] **Step 1: Pruebas que fallan.** Las peleas se insertan con `prisma.fight.create` y `createdAt` explícito; «ayer» se simula pasando `now`, sin tocar el reloj (el de WSL salta).

```ts
it('guarda los tres primeros de ayer en cada tramo, y no al cuarto')
  // cuatro peleones con 4, 3, 2 y 1 victorias → Podio: puestos 1, 2 y 3 de 'bajo', en ese orden
it('repetirlo no cambia nada')            // dos cerrarDias seguidos → 3 filas de Podio, 1 de DiaCerrado
it('dos a la vez cierran una sola vez')   // Promise.all de 5 podioDeAyer → todas iguales, 3 filas
it('el dia en curso no se cierra')        // peleas de hoy → Podio vacio
it('cierra los dias que nadie visito')
  // DiaCerrado con hace 4 dias; peleas hace 3 → cerrados hace 3, 2 y 1; podioDeAyer() = []; podiosDe(ganador).oro = 1
it('la primera vez no inventa podios')
  // sin DiaCerrado y con peleas de ayer → queda cerrado ayer, Podio vacio, cintasDeAyer().size = 0
it('una pelea justo a medianoche es del dia nuevo')
  // createdAt = nextReset(ayer) → no cuenta en el podio de ayer
```

- [ ] **Step 2:** `TEST_DATABASE_URL=… pnpm --filter @camorra/server exec vitest run src/podios.test.ts`. Falla: el módulo no existe.
- [ ] **Step 3: Implementar.** El cierre de cada día, en su propia transacción y del más antiguo al más reciente:

```ts
// La fila es el cerrojo: quien llega a la vez espera aqui y luego ve que ya esta.
const { count } = await tx.diaCerrado.createMany({ data: [{ dia }], skipDuplicates: true });
if (count === 0) return;
```

  Después, `tablasEntre` del día y `createMany` de las filas con `rank` de 1 a `PODIO`. `cerrarDias` mira el último `DiaCerrado`: si es ayer, no hace nada; si no hay ninguno, marca ayer sin calcular podio. Una pelea que empieza antes de medianoche y termina después del cierre se queda fuera: anotarlo con un comentario `ponytail:`.
- [ ] **Step 4:** repetir la prueba, junto a `src/rankings.test.ts` en el mismo comando. Pasan las dos.

### Task 3: La cinta y los podios en la API

**Files:**
- Modify: `packages/shared/src/api.ts`, `apps/server/src/db.ts`, `apps/server/src/rankings.ts`, `apps/server/src/routes.ts`, `apps/server/src/recomendadas.ts`, `apps/web/src/pages/DevCombate.tsx`
- Test: `apps/server/src/podios.test.ts`

**Interfaces:**
- Consumes: `podioDeAyer`, `cintasDeAyer`, `podiosDe`.
- Produces, en `shared`:
  - `cintaSchema = z.enum(['oro', 'plata', 'bronce'])`.
  - `bruteProfileSchema` y `filaTramoSchema`: `cinta: cintaSchema.nullable().default(null)`. Nula si no lleva o no se calculó para esa respuesta, como `rank`.
  - `bruteProfileSchema`: `podios: z.object({ oro, plata, bronce })` de enteros no negativos, `.nullable().default(null)`. Solo la llena `GET /api/brutes/:slug`, y no para bots.
  - `rankingsSchema.tramos[]`: `ganoAyer: z.object({ name, slug }).nullable().default(null)`.
  - `rowToProfile`: opciones nuevas `cinta?: Cinta | null` y `podios?: Record<Cinta, number>`.

- [ ] **Step 1: Pruebas que fallan**

```ts
it('la ficha dice la cinta de ayer y los podios de siempre')
  // Podio: oro ayer y bronce hace 5 dias → cinta 'oro', podios { oro: 1, plata: 0, bronce: 1 }
it('la cinta de antes de ayer ya no se lleva')        // cinta null, podios.oro = 1
it('la arena y las recomendadas traen la cinta del rival')
it('las tablas traen la cinta de cada fila, la de los mios y quien gano ayer en cada tramo')
  // tramos: bajo.ganoAyer = { name, slug }, alto.ganoAyer = null
it('si el que gano ayer se borro, no gana el segundo')
  // borrar al del puesto 1 → 200, ganoAyer null, el segundo sigue con cinta 'plata'
it('un bot no lleva cinta ni podios')
```

- [ ] **Step 2:** correrlas. Fallan por campos ausentes.
- [ ] **Step 3:** implementar. Una sola consulta de cintas por petición, dentro de los `Promise.all` que ya hay.
- [ ] **Step 4:** la prueba del archivo, más `src/api.test.ts` y `src/rankings.test.ts`, y `pnpm typecheck`. Todo pasa.

### Task 4: Cinta, «Ayer ganó X» y podios en la web

**Files:**
- Create: `apps/web/src/Cinta.tsx`
- Modify: `apps/web/src/competencia.ts`, `apps/web/src/TarjetaRival.tsx`, `apps/web/src/FilaRanking.tsx`, `apps/web/src/Cajon.tsx`, `apps/web/src/TablaTramo.tsx`, `apps/web/src/pages/Competencia.tsx`, `apps/web/src/pages/Brute.tsx`, `apps/web/src/iconos.tsx` (si `IconoResultado` no sirve tal cual), `apps/web/src/styles.css`, `apps/web/.impeccable/surfaces/src-pages-competencia-tsx.md`
- Test: `apps/web/src/competencia.test.ts`, `e2e/competencia.spec.ts`

**Interfaces:**
- Consumes: `cinta`, `podios` y `ganoAyer` de la tarea 3.
- Produces: `<Cinta cinta={Cinta | null} compacta?: boolean />`, que no pinta nada si es nula; `textoCinta(cinta: Cinta): string`; `textoPodios(podios: Record<Cinta, number>): string | null`.

- [ ] **Step 1: Pruebas que fallan**

```ts
expect(textoCinta('oro')).toBe('Cinta de oro: 1.º ayer');
expect(textoCinta('bronce')).toBe('Cinta de bronce: 3.º ayer');
expect(textoPodios({ oro: 0, plata: 0, bronce: 0 })).toBeNull();
expect(textoPodios({ oro: 1, plata: 0, bronce: 0 })).toBe('1 oro');
expect(textoPodios({ oro: 3, plata: 1, bronce: 2 })).toBe('3 oros, 1 plata y 2 bronces');
```

- [ ] **Step 2:** `pnpm --filter @camorra/web exec vitest run src/competencia.test.ts`. Falla. Implementar los dos textos y repetir. Pasa.
- [ ] **Step 3: Pintar.**
  - `Cinta`: una cinta colgando, en su metal (`--oro`, `--plata`, `--bronce`), con «1.º ayer» escrito. `compacta` deja solo el dibujo. En ambos casos el lector oye `textoCinta`. Forma distinta de `.rival-puesto`, que es la ficha del puesto de hoy.
  - Arena: entera, en `rival-grande-sellos`. Ficha: entera, bajo el nombre, en `ficha-ident`. Filas y cajón: compacta, junto al nombre.
  - Ficha: línea «Podios: 3 oros, 1 plata y 2 bronces» en `ficha-ident`; sin podios, nada.
  - Competencia, encima del cajón, y portada, en la cabecera de la tabla: «Ayer ganó <enlace a su ficha>», según el tramo que se mira. Con `ganoAyer` nulo, nada.
- [ ] **Step 4: e2e**, con las tablas inventadas como hace ya el archivo:

```ts
test('quien gano ayer se anuncia y lleva la cinta')
  // ganoAyer { name: 'Otro', slug } y filas[0].cinta = 'oro'
  // → texto «Ayer ganó Otro» con enlace a /b/<slug>, y la cinta con su nombre accesible
test('sin podio de ayer no queda hueco')   // ganoAyer null → no existe «Ayer ganó»
```

  `E2E_PORT` y `TEST_DATABASE_URL` propios; solo `e2e/competencia.spec.ts`.
- [ ] **Step 5: Mirarlo.** Un solo script de capturas a 360 px y 1280 px: competencia, portada, ficha con y sin podios, y arena con un rival que tenga cinta, puesto de hoy, racha y nombre de 20 caracteres. Que nada ensanche la página ni empuje la tarjeta. Después, `ux-reviewer`, solo sobre esas zonas.

### Task 5: Novedades y cierre

**Files:**
- Modify: `apps/web/src/novedades.ts`, `apps/web/src/novedadesVista.ts`

- [ ] **Step 1:** entrada nueva encima de la del 2026-12-24, con la fecha prevista de despliegue, y `ULTIMA_NOVEDAD` igual. Si se despliega el mismo 24, va dentro de esa entrada. Punto de tipo `nuevo`, sujeto «Cintas»: «los tres primeros de cada competencia llevan una cinta de oro, plata o bronce todo el día siguiente, y su ficha guarda los podios que han hecho.»
- [ ] **Step 2:** `pnpm check` con `TEST_DATABASE_URL`. Todo en verde.
- [ ] **Step 3:** revisar el diff entero contra «Review Focus» y dejarlo listo para que Kevin decida el commit.
