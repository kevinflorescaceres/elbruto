# Portada de quien ya juega (PR 1): plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que la portada abra con lo que te pasó y lo que puedes hacer, y cuente el día con cifras y caras en vez de frases.

**Architecture:** el servidor amplía dos rutas que ya existen (`/api/hoy` y `/api/avisos/peleas`), sin migraciones. En la web, `PortadaDiaria.tsx` se queda con el orden y las piezas nuevas van en archivos propios. El aviso emergente de peleas recibidas no se monta en esta portada: lo sustituye una sección.

**Tech Stack:** Fastify, Prisma, Zod, React 19, TanStack Query, CSS propio, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-21-portada-veterano-design.md`, apartado «PR 1».

## Global Constraints

- Orden: cartel con cuenta atrás, «Mientras no estabas», «A pelear», rival del día, «Los que más pegan hoy», «Hoy, en números», «Para ver».
- El cartel dice «Hoy en la calle», sin bajada. La pizarra dice «La tabla cierra en».
- La tabla: 10 filas, sin la nota «Solo salen los que han ganado alguna».
- «Mientras no estabas»: tres ataques como mucho. No sale si no hay.
- Una cifra a cero no sale. Sin peleas hoy, no sale «Hoy, en números».
- Desaparecen «Tu día», «lo verá toda la tabla», el sello «Rival» y el puesto bajo «A pelear».
- El oro y la madera, solo para lo ganado y el cartel. Verde y rojo, solo en «Ganaste» y «Perdiste». Colores, tamaños y espacios, con variables de `:root`; único corte, 48rem.
- Textos de la interfaz con tildes; comentarios del código sin ellas. El servidor no contiene reglas de juego.
- Editar con Edit/Write (hook de prettier y eslint). **No commitear ni pushear: lo pide Kevin.**

## Review Focus

1. Peleón sin peleas o con una mejora pendiente que perdió un ataque: sale el ataque, sin «Revancha» (tarea 4).
2. El mismo rival te ganó tres veces: tres filas, pero un solo botón, en la más reciente (tarea 4).
3. Recargar tras ver los ataques de hoy: siguen ahí, y no salta el emergente en la página siguiente (tareas 1 y 4).
4. La portada abierta a medianoche: la cuenta nunca pasa a negativo y la tabla se renueva (tarea 3).
5. Nombre de 20 caracteres con cara y sello de racha a 360 px: se corta el nombre, no la cara ni el marcador (tarea 5).

## Preparación

- Empezar cuando estén en `main` el hero (`feat/portada-hero`) y el #144 (pelea gratis): los dos cambian `PortadaDiaria.tsx`, y el hero rehace la cabecera de `Home.tsx`. Si alguno se retrasa, salir de `main` y rebasar después.
- Worktree `../elbruto-portada-veterano`, rama `feat/portada-veterano`, `pnpm install --frozen-lockfile`. Llevar ahí la spec y este plan.
- Base de tests propia (`camorra_e2e_veterano`) y `E2E_PORT` libre, para no pisar a otras sesiones.
- Anotar el JS inicial comprimido de `pnpm --filter @camorra/web build`, para compararlo en la tarea 7.

---

### Task 1: servidor, ataques recibidos para la portada

**Files:** Modify `packages/shared/src/api.ts`, `apps/server/src/avisos.ts`. Test `apps/server/src/avisos.test.ts`.

**Interfaces — Produces:**
- `peleaRecibidaSchema.rival` gana `appearance: appearanceSchema`.
- `peleaRecibidaSchema` gana `atacable: z.boolean()`: `puedeAtacar(nivel del mio, nivel del rival)`, con los niveles de ahora.
- `GET /api/avisos/peleas?hoy=1`: además de las no vistas, las recibidas desde `inicioDelDia()`. Sin parámetro, igual que ahora. La consulta se valida con `avisoPeleasQuery` en `shared`.

- [ ] **Step 1: Tests que fallan**, con los ayudantes del archivo (`jugador`, `atacar`, `aviso`; `aviso` acepta la ruta como segundo argumento):

```ts
it('con hoy=1 siguen saliendo las de hoy ya vistas', async () => {
  // a ataca a b; b marca vistas con `hasta`
  expect((await aviso(b.browser)).total).toBe(0);
  expect((await aviso(b.browser, '/api/avisos/peleas?hoy=1')).peleas.map((p) => p.id)).toEqual([id]);
});
it('con hoy=1 no vuelven las de ayer ya vistas', async () => {
  // la pelea con createdAt haceDias(2), vista
  expect((await aviso(b.browser, '/api/avisos/peleas?hoy=1')).total).toBe(0);
});
it('con hoy=1 tambien salen las de antes sin ver', async () => {
  // createdAt haceDias(2), sin marcar
  expect((await aviso(b.browser, '/api/avisos/peleas?hoy=1')).total).toBe(1);
});
it('dice si se le puede devolver el golpe, y con que cara', async () => {
  // a ataca a b, ambos de nivel 1; luego b sube a nivel 4
  expect(antes.peleas[0]).toMatchObject({ atacable: true, rival: { appearance: { gender: 'male' } } });
  expect(despues.peleas[0]?.atacable).toBe(false);
});
```

- [ ] **Step 2:** `pnpm --filter @camorra/server exec vitest run src/avisos.test.ts`. Esperado: fallan los cuatro nuevos.
- [ ] **Step 3: Implementar.** Con `hoy=1`, `desde` es la menor entre `peleasVistasHasta` y `inicioDelDia()`.
- [ ] **Step 4:** El mismo comando. Esperado: todo en verde.

### Task 2: servidor, la tabla con caras y las cifras del día

**Files:** Modify `packages/shared/src/api.ts`, `apps/server/src/hoy.ts`, `apps/server/src/destacadas.ts`. Test `apps/server/src/api.test.ts` («portada del dia») y el test de destacadas, si existe; si no, `apps/server/src/destacadas.test.ts`.

**Interfaces — Produces:**
- `filaHoySchema` gana `appearance: appearanceSchema`.
- `hoySchema` gana `cifras: z.object({ peleas, batacazos, rachasCortadas })`, enteros no negativos. Los peleones siguen en `participantes`.
- `contarDestacables(peleas: PeleaDelDia[]): { batacazos: number; rachasCortadas: number }` en `destacadas.ts`, sobre la misma `candidatas()` que elige las destacadas.
- `HOY_MAX = 10`.

`vencioRival` se queda en la respuesta: las pestañas abiertas con la web anterior lo exigen. Se quita en el PR 2.

- [ ] **Step 1: Tests que fallan.**

```ts
it('cuenta batacazos y rachas cortadas, no las peleas entre bots', () => {
  // una pelea que es las dos cosas, una de cada y un batacazo entre bots
  expect(contarDestacables(peleas)).toEqual({ batacazos: 2, rachasCortadas: 2 });
});
```

En «cuenta victorias y derrotas de hoy», las filas esperadas llevan `appearance: expect.any(Object)`, y se añade `expect(res.body.cifras.peleas).toBe(3)`. En «las peleas de ayer no cuentan», `cifras` es `{ peleas: 0, batacazos: 0, rachasCortadas: 0 }`.

- [ ] **Step 2:** `pnpm --filter @camorra/server exec vitest run src/api.test.ts src/destacadas.test.ts -t "portada del dia|batacazos"`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** La consulta de peleas de hoy pierde `LIMIT` y `PELEAS_MIRADAS`: destacadas y cifras salen del día entero. Actualizar el comentario `ponytail` con el nuevo límite conocido (una fila por pelea del día en memoria). `appearance` sale de la consulta de la tabla (agrupada por `b.id`) y se valida con `appearanceSchema.parse`.
- [ ] **Step 4:** El mismo comando. Esperado: PASS.

### Task 3: web, cuenta atrás en el cartel

**Files:** Create `apps/web/src/CuentaAtras.tsx`. Modify `apps/web/src/Cuenta.tsx`, `apps/web/src/pages/Home.tsx`, `apps/web/src/styles.css`. Test `apps/web/src/Cuenta.test.ts`.

**Interfaces — Produces:**
- `partesDeCuenta(hasta: number, ahora: number): { h: string; m: string; s: string }` en `Cuenta.tsx`, con dos cifras.
- `CuentaAtras({ hasta }: { hasta: string | undefined })`. Sin `hasta` pinta «--» y ocupa lo mismo, para que el cartel no salte.

- [ ] **Step 1: Test que falla.**

```ts
expect(partesDeCuenta(5 * H + 41 * M + 18 * S, 0)).toEqual({ h: '05', m: '41', s: '18' });
expect(partesDeCuenta(0, 5000)).toEqual({ h: '00', m: '00', s: '00' });
```

- [ ] **Step 2:** `pnpm --filter @camorra/web exec vitest run src/Cuenta.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** Va en `cabecera.extra` con `.pizarra`, cifras de 44 px y `tabular-nums`; a la derecha del título desde 48rem y debajo en el móvil. Las cifras llevan `aria-hidden`; al lado, un `.solo-lector` con «La tabla cierra a las 00:00» (hora local, sin `aria-live`). En `Home`, fuera la bajada; con `hoy.isError`, sin `extra`.
- [ ] **Step 4:** El mismo comando. Esperado: PASS.

### Task 4: web, «Mientras no estabas»

**Files:** Create `apps/web/src/MientrasNoEstabas.tsx`, `apps/web/src/recibidas.ts`. Modify `apps/web/src/AvisoPeleasModal.tsx`, `apps/web/src/ui.tsx`, `apps/web/src/api.ts`, `apps/web/src/pages/Home.tsx`, `apps/web/src/PortadaDiaria.tsx`, `apps/web/src/styles.css`. Test `apps/web/src/recibidas.test.ts`, `e2e/aviso-peleas.spec.ts`.

**Interfaces:**
- Consumes: `rival.appearance`, `atacable` y `?hoy=1` (tarea 1).
- Produces:
  - `conRevancha(peleas: PeleaRecibida[], brutes: BruteProfile[]): Set<string>` en `recibidas.ts`: ids de las peleas con botón. Perdida, `atacable`, con `fightsLeftToday > 0`, sin `pendingLevelUp`, y la más reciente de cada par mío-rival.
  - `api.avisoPeleasDeHoy()`, con el mismo tiempo máximo que `avisoPeleas`.
  - `darAvisoPorTerminado(): void` en `AvisoPeleasModal.tsx`: pone `terminado` a `true`.
  - `Pagina` gana `avisoDentro?: boolean`: no monta `AvisoPeleasModal` y las novedades no esperan.
  - `MientrasNoEstabas({ aviso, brutes }: { aviso: AvisoPeleas; brutes: BruteProfile[] })`.

- [ ] **Step 1: Tests que fallan** de `conRevancha`: perdida y atacable, sí; ganada, no; no atacable, no; sin peleas, no; mejora pendiente, no; tres derrotas contra el mismo rival, solo la primera de la lista; el mismo rival contra dos peleones míos, las dos.
- [ ] **Step 2:** `pnpm --filter @camorra/web exec vitest run src/recibidas.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - `Home` pide el aviso a la vez que `me` (clave `['avisos', 'portada']`, sin refrescar al volver a la pestaña, solo sin `masterSlug`), para que la sección no empuje la página al llegar. Con error o sin peleas, no hay sección.
  - Al pintarse, `marcarPeleasVistas(hasta)` y `darAvisoPorTerminado()`.
  - `Home` pasa `avisoDentro` solo en la portada de quien ya juega. La página de espera lleva `sinAvisos`: aún no se sabe qué portada toca.
  - Fila: busto de 52 px, «**Nano** atacó a Tomasa», «Perdiste · hoy · Ver pelea» (con `cuando`), sello de racha cortada si la hay, y «Revancha» con `usePelear(mio.slug)`. El botón no sale con `candadoActivo`. Mientras pelea dice «Peleando…», y el error sale con `role="alert"`.
  - Más de tres: «Y N más.», con «Ver su historial» si son todas del mismo peleón, como en el emergente.
- [ ] **Step 4:** El mismo comando. Esperado: PASS.
- [ ] **Step 5: e2e.** Los tres tests del emergente entran por `/ranking` en vez de `/`. Uno nuevo: en `/` sale la sección con el rival y ningún diálogo «Mientras no estabas»; tras recargar sigue; en `/ranking` no salta el emergente; «Revancha» lleva a `/fight/`. Forzar la derrota con `prisma.fight.update` (`winnerId` del atacante).
- [ ] **Step 6:** `pnpm e2e e2e/aviso-peleas.spec.ts`. Esperado: 4 en verde.

### Task 5: web, tabla con caras y cifras del día

**Files:** Create `apps/web/src/HoyEnNumeros.tsx`. Modify `apps/web/src/FilaRanking.tsx`, `apps/web/src/PortadaDiaria.tsx`, `apps/web/src/portada.ts`, `apps/web/src/styles.css`. Test `apps/web/src/portada.test.ts`.

**Interfaces:**
- Consumes: `appearance`, `cifras` y `participantes` (tarea 2).
- Produces:
  - `FilaRanking` gana `cara?: Appearance`: busto de 36 px a la izquierda del nombre en todos los anchos. `/ranking` y la portada de quien llega no la pasan y no cambian.
  - `cifrasDeHoy(hoy: Pick<Hoy, 'participantes' | 'cifras'>): { valor: number; texto: string; enlaza: boolean }[]` en `portada.ts`.
  - `textoPodio(faltan: number | null): string | null` en `portada.ts`.

- [ ] **Step 1: Tests que fallan.**

```ts
expect(cifrasDeHoy({ participantes: 23, cifras: { peleas: 87, batacazos: 2, rachasCortadas: 1 } })).toEqual([
  { valor: 23, texto: 'peleones en la calle', enlaza: false },
  { valor: 87, texto: 'peleas', enlaza: false },
  { valor: 2, texto: 'batacazos', enlaza: true },
  { valor: 1, texto: 'racha cortada', enlaza: true },
]);
// batacazos y rachas a 0: dos cifras. Todo a 0: [].
// En singular: 'peleón en la calle', 'pelea', 'batacazo'.
expect(textoPodio(3)).toBe('a 3 victorias del podio');
expect(textoPodio(1)).toBe('a una victoria del podio');
expect(textoPodio(0)).toBeNull();
```

- [ ] **Step 2:** `pnpm --filter @camorra/web exec vitest run src/portada.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** Pizarra de 2 × 2 en el móvil y de 4 columnas desde 48rem; las cifras que enlazan van a `#hoy-para-ver`. La fila propia fuera de la tabla lleva `textoPodio` como etiqueta. Fuera la nota de la tabla y el sello «Rival» (`.sello-rival`).
- [ ] **Step 4:** El mismo comando. Esperado: PASS.

### Task 6: web, racha junto a «A pelear», rival con cara y adiós a «Tu día»

**Files:** Create `apps/web/src/Palotes.tsx`, `apps/web/src/RachaDias.tsx`, `apps/web/src/RivalDelDia.tsx`. Modify `apps/web/src/RachasFicha.tsx`, `apps/web/src/PortadaDiaria.tsx`, `apps/web/src/portada.ts`, `apps/web/src/styles.css`. Test `apps/web/src/portada.test.ts`, `e2e/flujo.spec.ts`.

**Interfaces — Produces:**
- `Palotes` y `Grupo` pasan de `RachasFicha.tsx` a `Palotes.tsx`, sin cambios: la portada no debe cargar la ficha.
- `textoRacha(dias: Me['dias']): string` en `portada.ts` sustituye a `textoDias`.
- `razonDeHoy(...)` devuelve `string | null`: `null` cuando puede pelear.
- `RachaDias({ dias })` y `RivalDelDia({ turno })`.

- [ ] **Step 1: Tests que fallan.** Los de `textoDias` pasan a:

```ts
expect(textoRacha({ seguidos: 0, mejor: 0, jugoHoy: false })).toBe('Pelea hoy y empieza una racha.');
expect(textoRacha({ seguidos: 1, mejor: 1, jugoHoy: false })).toBe('1 día. Pelea hoy y van 2.');
expect(textoRacha({ seguidos: 4, mejor: 9, jugoHoy: false })).toBe('4 días seguidos. Pelea hoy y van 5.');
expect(textoRacha({ seguidos: 4, mejor: 9, jugoHoy: true })).toBe('4 días seguidos. Récord: 9.');
expect(textoRacha({ seguidos: 5, mejor: 5, jugoHoy: true })).toBe('5 días seguidos, tu récord.');
expect(textoRacha({ seguidos: 1, mejor: 1, jugoHoy: true })).toBe('1 día. Vuelve mañana y van 2.');
expect(razonDeHoy({ tipo: 'pelear', brute: ella() }, [fila], 1)).toBeNull();
```

- [ ] **Step 2:** `pnpm --filter @camorra/web exec vitest run src/portada.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - `RachaDias`, a la derecha del título: `seguidos` palotes y, si hoy no ha peleado, uno más en sombra (`hasta`).
  - `RivalDelDia`, tarjeta bajo «A pelear»: cinta «Gratis hoy» en madera y oro si `gratis`, o «Rival del día» en papel hondo; busto, nombre con enlace, nivel y botón, principal solo si es gratis. Conserva los textos y condiciones del #144, menos lo de la tabla. Vencido: «Ya le ganaste hoy. Mañana, otro.», sin botón. Pasa a usar `usePelear`, que tiene que invalidar también `['rival', slug]`.
  - Borrar `TuDia`, `PuestoDeHoy`, `textoDias` y los estilos `.hoy-tu-dia` y `.hoy-rival`. Si queda algún texto del #144 que diga «en «Tu día»», pasa a «más abajo».
  - Orden final de `PortadaDiaria`, el de Global Constraints.
- [ ] **Step 4:** El mismo comando. Esperado: PASS.
- [ ] **Step 5:** En `flujo.spec.ts`, la portada comprueba que `.rk-fila.mia` contiene el nombre propio. `pnpm e2e e2e/flujo.spec.ts`. Esperado: PASS.

### Task 7: novedades, brief y comprobación en pantalla

**Files:** Modify `apps/web/src/novedades.ts` (y `novedadesVista.ts` si la fecha es nueva), `apps/web/.impeccable/surfaces/src-pages-home-tsx.md`.

- [ ] **Step 1:** Novedad tipo `cambio`, sujeto «Portada»: «al entrar ves quién te atacó mientras no estabas y puedes pedirle la revancha. La tabla del día lleva caras y cuenta atrás, y el día se resume en números.» En el brief, el apartado del veterano.
- [ ] **Step 2:** En una sola llamada y en paralelo: `pnpm lint`, `pnpm typecheck` y `pnpm test --reporter=dot`. Esperado: los tres en verde.
- [ ] **Step 3:** Un solo script de capturas a 360, 390 y 1280 px, con los anchos en paralelo y datos simulados: sin peleas hoy; con pocas y con muchas; uno y varios peleones; con y sin ataques; sin peleas restantes; mejora pendiente; nombre de 20 caracteres con sello. Ni desborde horizontal ni nombres que empujen el marcador.
- [ ] **Step 4:** `ux-reviewer` sobre la portada a 390 y 1280 px, y corregir lo que encuentre.
- [ ] **Step 5:** Comparar el JS inicial con el anotado. Si sube más de 3 kB comprimidos, buscar qué se ha colado antes de seguir.
- [ ] **Step 6:** Enseñar las capturas a Kevin. El commit, el push y el PR, cuando los pida.
