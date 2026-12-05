# Opciones, modal de novedades y privacidad Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Modal con las novedades no vistas (desactivable en `/opciones`, sin cuenta), fuentes servidas desde Camorra y aviso de privacidad completo.

**Architecture:** Lógica pura en `novedades.ts` (qué entradas mostrar) y `opciones.ts` (preferencias en `localStorage`), con tests. `Pagina` monta un `<NovedadesModal>`; el combate y `/novedades` lo apagan con `sinNovedades`. Fuentes con `@fontsource`.

**Tech Stack:** React 19, react-router, vitest, `@fontsource/alegreya`, `@fontsource/alegreya-sans`.

**Spec:** `docs/superpowers/specs/2026-12-03-opciones-novedades-design.md`

## Global Constraints

- Rama `feat/opciones` desde `origin/main`, en worktree propio (`../elbruto-opciones`). Independiente de `feat/bots-chilenos`.
- Textos de interfaz con tildes; comentarios sin tildes. Commits de una línea, Conventional Commits en español, sin trailers.
- Página nueva = `<Route>` en `apps/web/src/main.tsx` + patrón en `RUTAS` (`apps/server/src/web.ts`).
- Almacén: `localStorage` envuelto como en `novedades.ts` (`almacenPorDefecto`, try/catch): sin almacén no se rompe nada.
- Claves: `camorra:novedades-vista` (existe), `camorra:opciones` (nueva, JSON `{ "novedadesAlEntrar": boolean }`).
- Máximo 3 entradas en el modal.

## Review Focus

- `localStorage` bloqueado o que lanza → el modal no sale en bucle ni rompe la página; Opciones muestra el checkbox marcado y no peta al cambiarlo (tests en Tasks 1-2).
- JSON corrupto en `camorra:opciones` → se toman los valores por defecto (test en Task 2).
- Abrir el modal y navegar con el enlace «Ver todas las novedades» → queda marcada como vista, no reaparece en /novedades (Task 3).
- Dos pestañas abiertas → cerrar en una no hace que la otra lo vuelva a enseñar tras navegar (se lee el almacén en cada montaje; Task 3).
- La CSP sin Google → las fuentes cargan desde `'self'` en producción (`pnpm e2e`, Task 4).

---

### Task 1: Qué novedades enseñar

**Files:** Modify `apps/web/src/novedades.ts`; Test `apps/web/src/novedades.test.ts`

**Interfaces:**
- Produces: `novedadesSinVer(vista: string | null, todas: readonly Novedad[] = NOVEDADES): { entradas: Novedad[]; hayMas: boolean }`. `vista === null` → solo `todas[0]`. Si no → entradas con `fecha > vista` (comparación de cadenas ISO), las 3 primeras; `hayMas` si había más de 3. Vacío si `vista` es la última.

- [ ] **Step 1: tests**

```ts
const N = (fecha: string): Novedad => ({ fecha, puntos: [{ tipo: 'nuevo', texto: 'x' }] });
const todas = ['2026-12-05', '2026-12-04', '2026-12-03', '2026-12-02', '2026-12-01'].map(N);
it('primera visita: solo la ultima', () => {
  expect(novedadesSinVer(null, todas)).toEqual({ entradas: [todas[0]], hayMas: false });
});
it('vista al dia: nada', () => {
  expect(novedadesSinVer('2026-12-05', todas).entradas).toEqual([]);
});
it('vuelve tras dos entradas: esas dos', () => {
  expect(novedadesSinVer('2026-12-03', todas)).toEqual({ entradas: todas.slice(0, 2), hayMas: false });
});
it('vuelve tras mucho: tres y hayMas', () => {
  expect(novedadesSinVer('2026-11-01', todas)).toEqual({ entradas: todas.slice(0, 3), hayMas: true });
});
```

- [ ] **Step 2:** `pnpm exec vitest run apps/web/src/novedades.test.ts` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mismo comando → PASS.
- [ ] **Step 5:** Commit `feat(web): que novedades sin ver ensenar al entrar`.

### Task 2: Preferencias y página `/opciones`

**Files:** Create `apps/web/src/opciones.ts`, `apps/web/src/opciones.test.ts`, `apps/web/src/pages/Opciones.tsx`; Modify `apps/web/src/main.tsx`, `apps/server/src/web.ts` (`/^\/opciones$/`), `apps/web/src/ui.tsx` (enlace «Opciones» en el pie entre Glosario y Condiciones), `apps/web/src/styles.css` (`.opcion`).

**Interfaces:**
- Produces: `interface Opciones { novedadesAlEntrar: boolean }`, `OPCIONES_POR_DEFECTO: Opciones` (`{ novedadesAlEntrar: true }`), `leerOpciones(almacen?): Opciones`, `guardarOpciones(o: Opciones, almacen?): void`. Mismo tipo `Almacen` y `almacenPorDefecto` que `novedades.ts` (exportarlos de allí o moverlos a un `almacen.ts` compartido; los usa también `enlacesPendientes.ts`, pero no tocarlo).

- [ ] **Step 1: tests** — sin nada guardado → por defecto; guardar `{ novedadesAlEntrar: false }` y leer → `false`; JSON corrupto (`'{'`) → por defecto; almacén `null` o que lanza → por defecto y `guardarOpciones` no lanza; JSON con campo de otro tipo (`{"novedadesAlEntrar":"no"}`) → por defecto.
- [ ] **Step 2:** `pnpm exec vitest run apps/web/src/opciones.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `opciones.ts` (validar con Zod de `zod`, ya dependencia de la web vía shared; si no lo es, validación a mano del booleano). Página `Opciones.tsx` según la maqueta aprobada: `Pagina` con `volver` (`useVolverAPortada`), cabecera «Opciones», bajada «Se guardan en este navegador. No hace falta cuenta.», una `tarjeta` con `<label className="opcion"><input type="checkbox">` «Mostrar las novedades al entrar» y la explicación «Cuando haya algo nuevo que no hayas visto, te lo contamos en una ventana al entrar.». Estado local inicializado con `leerOpciones()`; `onChange` guarda.
- [ ] **Step 4:** Mismo comando → PASS; `pnpm exec vitest run apps/server/src/web.test.ts` → PASS (cruce de rutas).
- [ ] **Step 5:** Commit `feat(web): pagina de opciones sin cuenta`.

### Task 3: El modal

**Files:** Create `apps/web/src/NovedadesModal.tsx`; Modify `apps/web/src/ui.tsx` (`Pagina` acepta `sinNovedades?: boolean` y monta `<NovedadesModal />` si no), `apps/web/src/pages/Fight.tsx` y `apps/web/src/pages/Novedades.tsx` (pasan `sinNovedades` en **todas** sus `<Pagina>`), `apps/web/src/styles.css`, `apps/web/DESIGN.md` + `apps/web/.impeccable/design-full.md` (el modal es un patrón nuevo).

**Interfaces:**
- Consumes: `novedadesSinVer`, `leerVista`, `marcarVista`, `formatearFecha`, `ETIQUETA` (Task 1 / existentes); `leerOpciones` (Task 2).

Comportamiento (maqueta aprobada):
- Al montar: si `leerOpciones().novedadesAlEntrar` y `novedadesSinVer(leerVista()).entradas.length > 0`, `dialogRef.current.showModal()`.
- Contenido: `<h2>Novedades</h2>`, bajada «Lo que ha cambiado desde tu última visita.» (primera visita: «En qué anda el juego.»), por entrada la fecha (`formatearFecha`) y sus puntos con la etiqueta (`ETIQUETA[tipo]`). Pie: enlace «Ver todas las novedades» (`/novedades`, siempre) y botón principal «Entendido». Nota final: «Puedes dejar de verlas al entrar desde Opciones.» con enlace a `/opciones`.
- Cualquier cierre (`close` del dialog: botón, Escape) y los dos enlaces llaman a `marcarVista()` y cierran.
- Sin almacén: `marcarVista` no guarda y el modal reaparecería en cada página → una variable de módulo (`let yaMostrado = false`) evita que se vuelva a abrir en la misma carga de la app.
- Foco: el `<dialog>` nativo lo gestiona; el botón «Entendido» con `autoFocus`.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** `pnpm typecheck && pnpm lint && pnpm test` → PASS (salvo el error preexistente de `api.test.ts` si sigue en main; anotarlo).
- [ ] **Step 3:** `pnpm dev` y comprobar a mano: borrar `localStorage` → modal en portada con la última entrada; Entendido → no vuelve al navegar; `/fight/:id` limpio; desmarcar en Opciones y poner `camorra:novedades-vista` a una fecha vieja → no sale.
- [ ] **Step 4:** `/impeccable` sobre `apps/web/src/NovedadesModal.tsx` y `ux-reviewer` en móvil y escritorio (modal y Opciones). Aplicar lo material.
- [ ] **Step 5:** Commit `feat(web): modal con las novedades sin ver al entrar`.

### Task 4: Fuentes propias y aviso de privacidad

**Files:** Modify `apps/web/package.json` (+ `@fontsource/alegreya`, `@fontsource/alegreya-sans`), `apps/web/src/main.tsx` (imports de los pesos 700/800 y 400/500/700, solo `latin` si el paquete separa subconjuntos), `apps/web/index.html` (fuera los 3 `<link>` de Google), `apps/server/src/app.ts:96-97` (CSP sin Google), `apps/web/src/pages/Legal.tsx`.

- [ ] **Step 1:** Instalar y cambiar imports, `index.html` y CSP. Si hay un test de cabeceras que fije la CSP (`cabeceras.test.ts`), actualizarlo.
- [ ] **Step 2:** Reescribir «Qué guardamos» en `Legal.tsx`: cookie de sesión (igual que hoy); nuevo párrafo «En tu navegador» con lo que guarda `localStorage` (tus opciones, la última novedad que viste, si ya viste el aviso de «Opina» y los enlaces de recuperación que aún no confirmaste haber guardado), que no se envía a ningún sitio y se borra al borrar los datos del sitio; nuevo párrafo sobre Cloudflare (la web pasa por Cloudflare, que ve la IP y las peticiones para protegerla y servirla; no la usamos para nada más). Quitar «Es la única cookie que ponemos» si deja de ser exacto (sigue siendo la única cookie: mantenerlo y añadir «además, el navegador guarda…»). Resend como está. Enseñar el texto a Kevin antes del commit.
- [ ] **Step 3:** `pnpm build` (o el de la web) y `pnpm e2e` → PASS; en el e2e o a mano con el build, la pestaña Network no pide nada a `fonts.googleapis.com`/`gstatic`.
- [ ] **Step 4:** Commit `feat(web): fuentes servidas desde camorra y aviso de privacidad completo`.

### Task 5: Novedades y PR (con permiso)

- [ ] Entrada en `novedades.ts` con la fecha del despliegue (Opciones, modal). Si `feat/bots-chilenos` se despliega el mismo día, comparten entrada.
- [ ] Push y PR solo cuando Kevin lo pida.
