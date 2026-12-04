# Aviso de peleas recibidas al entrar

## Context

Hoy, cuando otro jugador ataca a uno de tus luchadores, no te enteras: el defensor nunca recibe aviso
y el historial (`GET /api/brutes/:slug/fights`) ni siquiera distingue si atacaste o defendiste.
Kevin quiere que al entrar salga un popup con las peleas 1v1 que otros iniciaron contra sus luchadores
mientras no estaba, con un checkbox «No volver a mostrar» y un enlace a `/opciones`.

Decisiones de Kevin:
- **El «visto» vive en el servidor**, para que no se repita entre dispositivos de una misma cuenta.
- **Solo 1v1.** Los retos 2v2 se siguen viendo en `/2v2`.
- **Habrá checkbox en el popup y la opción en `/opciones`**, para poder reactivarlo.
- **Si también hay novedades, los popups salen en fila:** primero el de peleas y, al cerrarlo, el de novedades.

Depende de `feat/opciones` (sin push, worktree `~/code/elbruto-opciones`): ahí están `/opciones`,
`opciones.ts`, `almacen.ts` y `NovedadesModal`. Este trabajo va en una rama nueva `feat/aviso-peleas`
creada desde `feat/opciones`, en su propio worktree, con su PR apilado sobre el de opciones.

## Approaches

Tras las respuestas queda un camino sensato. Las alternativas descartadas son:
- **localStorage para el «visto»:** Kevin eligió servidor.
- **Meter las peleas en `/api/me`:** `/api/me` se llama en todas las páginas y le sumaría una consulta a cada una.
- **Un popup único con dos secciones:** Kevin eligió que vayan en fila.

## Diseño

### Servidor (`apps/server`)
- **Migración:** `Keeper.peleasVistasHasta DateTime?` en `apps/server/prisma/schema.prisma`.
  - El prefijo del archivo sale de `date -u +%Y%m%d%H%M%S`.
- **`GET /api/avisos/peleas`:**
  - Devuelve las peleas `Fight` donde `bruteB.keeperId = yo`, `bruteA.keeperId` es distinto de `yo`
    (por si una pelea vieja quedó entre luchadores propios) y `createdAt > peleasVistasHasta`.
  - Se ordenan por `createdAt` desc y se limitan a 5, con `total` y `hasta` (el `createdAt` de la más reciente).
  - Usa el índice existente `[bruteBId, createdAt]`.
  - Cada fila lleva `{ id, createdAt, mio {name, slug}, rival {name, slug, level}, gane }`.
  - Sin keeper (es una lectura y no lo crea, como en `account.ts:155-164`), responde la lista vacía.
- **`POST /api/avisos/peleas/vistas` con `{ hasta }`:**
  - Guarda `peleasVistasHasta = max(actual, hasta)`.
  - Se usa el `hasta` que devolvió el GET, no `now()`, para no tragarse una pelea que llegue con el popup abierto.
- **Primera vez (`peleasVistasHasta` null):** solo cuentan las de los últimos 7 días. Esto es decisión mía:
  evita que al desplegar a todos les salga su historial completo.
- **Esquemas Zod** en `packages/shared/src/api.ts`, junto a `fightSummarySchema`. El cliente se añade en `apps/web/src/api.ts`.
- **Sin reglas de juego:** es solo una consulta, nada va al motor.

### Web (`apps/web`)
- **`opciones.ts`:** nueva opción `peleasAlEntrar: boolean` (por defecto true).
  - Cada campo del esquema lleva `.default(true)`. Si no, el valor ya guardado `{novedadesAlEntrar}`
    deja de validar y se resetean las opciones.
- **`/opciones` (`pages/Opciones.tsx`):** un segundo `label.opcion`, «Avisarme de las peleas que tuve mientras no estaba».
- **`AvisoPeleasModal.tsx`:** copia el patrón de `NovedadesModal.tsx`.
  - Es un `<dialog>` nativo con `showModal`, foco al `h2` y un flag de módulo para mostrarse una vez por carga.
  - **Contenido:**
    - título «Mientras no estabas»;
    - filas del tipo «Rufián perdió contra X (nv. 4)», cada una enlazada a `/fight/:id`;
    - «y N más» cuando hay más de 5, con un enlace a la ficha si son de un solo luchador;
    - al pie, el checkbox «No volver a mostrar», el enlace a `/opciones` y el botón «Entendido».
  - **Cualquier cierre** hace el POST de vistas y, si el checkbox está marcado, guarda `peleasAlEntrar: false`.
  - **No se muestra** si la opción está apagada o no hay peleas. En ese caso no marca nada: al reactivarla salen las pendientes.
- **Cola en `Pagina` (`ui.tsx`):**
  - Primero monta `AvisoPeleasModal`. Cuando termina (cerrado, sin peleas, apagado o con error de red),
    monta `NovedadesModal`.
  - El prop de exclusión de páginas como `Fight.tsx` cubre los dos popups.
- **Textos:** con tildes. Estilos: se reutilizan las clases `novedades-modal*` o se generalizan como `aviso-modal*`.

### De paso: atacó o defendió en el historial 1v1 (commit aparte)
- **Esquema:** `fightSummarySchema` (`packages/shared/src/api.ts`, ~160-172) suma `atacaste: boolean`.
- **Servidor:** `GET /api/brutes/:slug/fights` (`apps/server/src/routes.ts:289-328`) lo rellena con `fight.bruteAId === brute.id`.
  Las peleas guardadas ya traen este dato, así que no hace falta migrarlas.
- **Web:** en `pages/Brute.tsx` (`ul.historial`, ~343-360) cada fila muestra una marca corta.
  - Puede ser «Atacó» / «Defendió», o un icono con texto accesible. Como el resultado ya está en la fila, la marca no debe competir con él.
- **Test:** el de integración del historial comprueba los dos casos.

## Archivos críticos
- `apps/server/prisma/schema.prisma`, más una migración nueva
- `apps/server/src/` (las rutas nuevas junto a `routes.ts` o `account.ts`, y su test de integración)
- `packages/shared/src/api.ts`
- `apps/web/src/{api.ts, opciones.ts, ui.tsx, AvisoPeleasModal.tsx, pages/Opciones.tsx, pages/Brute.tsx, styles.css}`
- `apps/server/src/routes.ts` (historial)

## Verificación
- **Test de integración del servidor** contra `camorra_test`. Debe cubrir:
  - solo las peleas donde defendí;
  - excluir las peleas entre luchadores propios;
  - el corte por `peleasVistasHasta` y por los 7 días;
  - que `POST vistas` nunca retrocede;
  - que sin keeper devuelve la lista vacía.
- **Test de `opciones.ts`:** un valor guardado antiguo (`{novedadesAlEntrar:false}`) se conserva y suma `peleasAlEntrar:true`.
- **`pnpm test`, `pnpm lint` y `pnpm e2e`.** El worktree necesita el `.env` copiado.
- **Prueba manual con `pnpm dev`:**
  - Con dos navegadores, el B ataca a un luchador de A. Al recargar A sale el popup; al cerrarlo, las novedades.
  - Al recargar de nuevo ya no sale nada.
  - Con el checkbox marcado no vuelve a salir; en `/opciones` se reactiva.
  - Con el teclado: Tab, Escape y el foco al cerrar.
