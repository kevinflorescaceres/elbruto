# «Elige rival» en el móvil: plan

**Objetivo:** abrir la arena en el móvil como modal a pantalla completa sobre la página de antes.

**Arquitectura:** `Rutas` (main.tsx) deja de distinguir el móvil: `/b/:slug/arena` siempre pinta debajo el `fondo` (o la ficha) y `ArenaEncima` encima. El CSS de `.arena-modal` lo hace de pantalla completa por debajo de 48rem.

**Diseño:** `docs/superpowers/specs/2026-12-22-elige-rival-movil-design.md`

**Restricciones:** sin commit ni push hasta que Kevin lo pida. Textos con tildes, comentarios sin ellas. Novedad con fecha 2026-12-22.

**Dónde puede fallar:** trozo de la arena que ya no existe tras un despliegue; Esc en un popover que cierre también el modal; tarjeta tapada por el pie en 360×640 y en horizontal; volver a pelear desde el final del combate; girar el móvil con el modal abierto.

### Tarea 1: el modal en el móvil

**Archivos:** `apps/web/src/main.tsx`, `apps/web/src/pages/Arena.tsx`, `apps/web/src/styles.css`, `apps/server/src/web.ts` y su test, `e2e/arena.spec.ts`.

- [ ] e2e: en 390×844 el diálogo «Elige rival» mide la pantalla entera; «atrás» y la equis dejan la misma ficha (marca en el DOM) con su scroll; tras cerrar un popover con Esc el modal sigue abierto; desde el final de un combate se abre encima y se puede volver a pelear.
- [ ] e2e: el test de la tarjeta mide contra `.arena-modal .modal-pie` en vez de `.confirmar`.
- [ ] `web.test.ts`: `/b/x/arena` sigue siendo ruta del frontend y su página es `Brute`.
- [ ] Verlos fallar, implementar y verlos pasar.
- [ ] `ArenaEncima` se baja con `bajarPagina`, que recarga si el trozo ya no existe.

### Tarea 2: pausar lo tapado

**Archivos:** `apps/web/src/ui.tsx` (`useTapadaEntera(): boolean`, con algo encima y en móvil), `pages/Brute.tsx`.

- [ ] e2e: con el modal abierto en el móvil, la escena de la ficha no pinta fotogramas.
- [ ] La ficha pasa `pausado={armeria || tapada}` a su escena.

### Tarea 3: textos y documentación

- [ ] Entrada 2026-12-22 en `novedades.ts` y `ULTIMA_NOVEDAD`.
- [ ] `design-full.md` (Modal, Elegir rival), el brief de la arena y los comentarios que dicen «solo en escritorio».
- [ ] `pnpm check`, los e2e de arena, flujo y portada, y capturas en 360×640, 390×844, 667×375 y la lista.
