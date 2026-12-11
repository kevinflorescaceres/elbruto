---
name: proyecto-camorra
description: Camorra UX review context - target device, tokens, how to run Playwright, pages reviewed and open findings
metadata:
  type: project
---

Juego web de peleas automaticas, espanol con tildes, movil primero (360 px) y escritorio 1280.
Tokens en apps/web/src/styles.css (:root, lineas 6-68) y apps/web/DESIGN.md; PRODUCT.md en la raiz.

Playwright para scripts sueltos: import de
`/home/lenovoloq0/code/elbruto/node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs`
(no hay node_modules/playwright en la raiz). No hay @axe-core. Chromium headless da mensajes de
validacion nativos en ingles aunque se pida locale es-CL: no es hallazgo.
Impeccable detect: solo da `repeating-stripes-gradient` (advisory, cabecera de toda la web), ya conocido.

Contraste calculado: --acento #7a3a3a sobre --papel-claro 7.35; --tinta-suave sobre --papel-hondo 7.28.

**Revision 2026-12-03 (rama feat/cuentas, /cuenta y /entrar/:token):** hallazgos abiertos:

- «Crea una cuenta» y «Pedir otro enlace» llevan a /cuenta en modo Entrar, no en el modo pedido.
- Cambiar de modo en Cuenta.tsx quita el boton pulsado: foco a body.
- Fallo() en Cuenta.tsx/Entrar.tsx muestra error.message crudo («Failed to fetch»); CrearPeleon usa ApiError.
- Entrar (clave o enlace) tambien se lleva los peleones anonimos del navegador, sin avisar.
- Tarjeta «Guarda este enlace» con cuenta: dice «única forma» y Copiar sigue en principal.

**Revision 2026-12-03 (rama feat/2v2-web, /2v2, /2v2/:id, /dev/combate/4?modo=2v2):** hallazgos abiertos:

- Tarjeta elegida + hover (escritorio): texto papel-claro sobre papel-hondo 1,29:1 (styles.css button:hover
  gana en color a [aria-pressed]); afecta tambien a Arena. Previo a la rama.
- DuoFight.tsx: foco al final solo depende de [terminado] y el h2 aun no existe: foco a body, sin scroll
  a la tarjeta (Fight.tsx:88-101 lo hace bien).
- Visitante en /2v2/:id: sin bajada ni «¿Y tú?» (el 1v1 los tiene).
- Tarjeta apagada: el motivo («Le falta llegar a nivel 3») a 2,6:1 por opacity .5.
- Nombre bajo la barra del marcador 2v2 casi equidistante de la barra de abajo.
- Historial dice «Ganó/Perdió» (singular) para una pareja; nombres() siempre «y» (no «e»).
- Impeccable detect da exit 1 (no escanea) en /2v2/:id; /2v2 solo el advisory de rayas.

**Revision 2026-12-03 (worktree ../elbruto-opciones, rama feat/opciones: modal de novedades y /opciones):**
Playwright ahi: import default de `node_modules/.pnpm/@playwright+test@1.65.1/.../@playwright/test/index.js`
(CJS: `const { chromium } = pw`), script en scratchpad, no en el repo. Vite sin backend en :5199.
Hallazgos abiertos:

- .novedades-modal sin box-sizing border-box: a 390 mide 402 px y a 800 de alto sale a y=-10 (DESIGN pide 16 px).
- Con 3 entradas, el modal mide ~3000 px en movil y la unica salida visible esta al final, sin pista de scroll.
- Segunda regla `.opcion` al final de styles.css choca con la de LevelUp/EstrenarRopa: bicho apilado sobre el peleon.
- Enlaces del modal por debajo de 44 px (26 y 14 de alto). Primera visita: un changelog antes de ver el juego.
- Impeccable da low-contrast en p.cabecera-bajada (madera): falso positivo, el fondo real es oscuro.

**Revision 2026-12-11 (rama feat/orden-peleones, buscar/ordenar en «Mis peleones»):** APROBADO. Para verla:
mockear `**/api/me` con 6 perfiles reales (script base en el scratchpad de la sesion; la base no tiene jugador
con 5+). Impeccable detect no ve los controles (sin mock sale la portada de visitante). --linea sobre --papel 3,34.
Sus tres avisos (foco de «Ver todos», live con «0 peleones», equis de ~13 px) se arreglaron en el mismo PR (#97).

**How to apply:** revisar si siguen abiertos antes de repetirlos.
