# Apariencia elegible: plan

> **Para quien lo ejecute:** se hace en la misma sesión con superpowers:executing-plans. Los pasos llevan casilla (`- [ ]`).

**Objetivo:** elegir la cara de un peleón al crearlo o, una sola vez, desde su ficha.

**Arquitectura:** el motor sigue tirando la cara del nombre y la sustituye al final si viene una elegida. El servidor
guarda si queda el cambio (`Brute.cambioAspecto`). La web tiene un solo editor, con dos modos.

**Spec:** `docs/superpowers/specs/2026-12-26-apariencia-elegible-design.md`

## Reglas para todas las tareas

- `ENGINE_VERSION` no cambia; cifras, maña y `rollAppearance` tampoco, para ningún nombre.
- Todo lo que cruza la red se valida con Zod de `packages/shared`. Las reglas viven en el motor.
- Textos con tildes; comentarios del código sin ellas.
- Sin commits hasta que Kevin lo pida: el paso final de cada tarea es la prueba en verde.
- Tests del servidor contra una base propia (`TEST_DATABASE_URL`, `camorra_test_apariencia`).

## A vigilar

1. Peleón viejo sin todos los campos, renombrado: conserva la cara que se le veía (tarea 3).
2. Dos pestañas que guardan a la vez: solo gana una (tarea 2).
3. Pestaña abierta con la web vieja: la ficha sigue validando (tarea 2, `pendingOutfit: false`).
4. Personalizar y después cambiar el nombre o el sexo: no se pierde lo elegido (tarea 5).
5. Mujer con barba guardada que vuelve a hombre: la barba sigue ahí (tarea 4).

## PR 1: motor y servidor

### Tarea 1: el motor acepta una apariencia elegida

**Archivos:** `packages/engine/src/{types,brute}.ts`; test en `apariencia.test.ts`.

**Produce:**
- `type AparienciaElegida = Required<Omit<Appearance, 'gender'>>`
- `RANGOS_APARIENCIA: Record<keyof AparienciaElegida, number>` (body 2, head 3, hair 5, skinColor 8, hairColor 5,
  clothColor 7 y los de `RANGOS_POR_SEMILLA`)
- `aparienciaCompleta(a: Appearance, slug: string): Required<Appearance>`: rellena lo que falta con lo que se pinta hoy
- `createBrute(name, gender?, elegida?: AparienciaElegida): Brute`

- [ ] Tests: con elegida, todo es igual salvo `appearance`; un campo fuera de rango o no entero lanza error;
  `aparienciaCompleta` rellena desde el slug, `gender` ausente es `male` y no pisa lo guardado.
- [ ] Verlos fallar, implementar, y en verde: `pnpm --filter @camorra/engine exec vitest run src/apariencia.test.ts`.

### Tarea 2: crear con aspecto y cambiarlo una vez; «Ropa nueva» fuera

**Archivos:** `packages/shared/src/{fight,api}.ts`, `schema.prisma` y migración, `apps/server/src/{db,routes}.ts`,
`api.test.ts`; en la web, `api.ts`, `EstrenarRopa.tsx` (se borra), `pages/{Brute,DevCombate}.tsx`, `styles.css`.

**Consume:** tarea 1. **Produce:**
- `aparienciaElegidaSchema` (los 12 campos, máximos de `RANGOS_APARIENCIA`)
- `createBruteBody.appearance?: AparienciaElegida`
- `aspectoBody = aparienciaElegidaSchema.extend({ gender })`, `aspectoResponse = { brute }`
- `BruteProfile.cambioAspecto: boolean` (por defecto `false`)
- `POST /api/brutes/:slug/appearance`; `api.cambiarAspecto(slug, aspecto)`

- [ ] Tests del servidor: crear sin aspecto deja el cambio; crear con aspecto lo guarda y lo gasta; 400 fuera de rango o
  con campos de menos; cambio 200 con sexo incluido y luego 409; ajeno 403; bot 409; dos a la vez, un 200 y un 409;
  las cifras no cambian; el registro deja `tipo: 'aspecto'` en los dos casos.
- [ ] Verlos fallar. Migración con prefijo de `date -u +%Y%m%d%H%M%S`: columna `true` por defecto y `false` en bots.
- [ ] Implementar el cambio con `updateMany({ where: { id, cambioAspecto: true, isBot: false } })`, como los puntos.
- [ ] Quitar `outfitPending`, `chooseOutfit`, `OUTFIT_DE_SIEMPRE`, la ruta `/outfit`, sus esquemas, `EstrenarRopa` y sus
  estilos. `pendingOutfit` queda en el esquema con `false` fijo.
- [ ] Actualizar `ARTE-Y-TOKENS.md` §1.6, los comentarios de `types.ts` y `schema.prisma`, y `apps/server/CLAUDE.md`.

### Tarea 3: `admin rename` conserva la cara

**Archivos:** crear `apps/server/src/renombrar.ts` y su test; `admin.ts` lo llama.

**Produce:** `renombrar(slug: string, nuevo: string): Promise<string>` (devuelve el slug nuevo).

- [ ] Tests: conserva la apariencia elegida; a uno viejo sin campos le guarda los que se le veían; nombre inválido, error.
- [ ] Implementar con `aparienciaCompleta(actual, slugDeAntes)`. `pnpm check` en verde y PR 1 listo.

## PR 2: el editor

### Tarea 4: las opciones

**Archivos:** crear `apps/web/src/art/opciones.ts` y su test.

**Produce:** `GRUPOS_ASPECTO`, `opcionesDe(campo, a: AspectoCompleto): Opcion[]` (`{ valor, nombre }`),
`marcada(campo, a): number` (el valor que se pinta) y `alAzar(a, rnd: () => number): AspectoCompleto`.

- [ ] Tests: todas en rango; ninguna pareja con el mismo dibujo, de hombre y de mujer (la boca, con su gesto); siempre
  hay una marcada; mujer sin barba pero la conserva; segundo color distinto del primero; `alAzar` no toca el sexo.
- [ ] Nombres mirando el dibujo. Implementar.

### Tarea 5: el editor al crear

**Archivos:** crear `EditorAspecto.tsx`; `CrearPeleon.tsx`, `HeroPortada.tsx`, `api.ts`, `styles.css`; e2e nuevo.

**Produce:** `<EditorAspecto abierto alCerrar nombre slug inicial original unaVez alGuardar />`;
`useCrearPeleon` gana `elegida`, `personalizar(a)` y `candidatos` ya con lo elegido.

- [ ] e2e: crear personalizado (la ficha lo enseña y no ofrece cambio); personalizar y cambiar el nombre conserva; «Volver al
  del nombre» crea sin gastar el cambio; sin nombre, «Personalizar aspecto» dice lo que falta.
- [ ] Implementar desde la maqueta (`apps/web/.impeccable/mocks/apariencia/`).

### Tarea 6: el cambio en la ficha

**Archivos:** `pages/Brute.tsx`, `styles.css`, `novedades.ts`, `novedadesVista.ts`, `ComoSeJuega.tsx`, `DESIGN.md` si toca; e2e.

- [ ] e2e: cambiar, confirmar, recargar (sigue y ya no se ofrece); un ajeno no lo ve; cerrar sin guardar no gasta.
- [ ] Implementar, `ux-reviewer` a 360 px y en escritorio, novedades al día del despliegue, `pnpm check` y e2e.
