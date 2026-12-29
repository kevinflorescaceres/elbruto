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

**Revision 2026-12-19 (worktree ../elbruto-arena-deslizar, rama feat/arena-deslizar, carrusel de la arena):** NO APROBADO.
Metodo: spec temporal en e2e/ con `--fully-parallel --workers=3` (~47 s), tandas con page.route guardando un rival base (la base no
tiene bots), gestos con Input.dispatchTouchEvent. 844x390 ya es rejilla (>=48rem); el carrusel apaisado se ve a 667x375. Abiertos:

- Con teclado no se puede pelear con el rival elegido: Tab cambia la eleccion y acaba en «Mostrar más», con el boton apagado.
- Al volver la red se recarga la tanda y el boton pasa a otro rival sin avisar.
- A 360x640 la barra tapa la ultima linea si hay sello de racha; el sello queda a la izquierda.
- Previos: foco a body tras «Mostrar más»; el error de pelear sale fuera de la vista; foco tapado por `.confirmar`.

**Revision 2026-12-21 (worktree ../elbruto-arena-tarjeta, tarjeta grande del rival + opcion carruselRivales, solo movil):** APROBADO con avisos.
Metodo: spec temporal en e2e/ (borrado al final) con `TEST_DATABASE_URL=.../camorra_e2e_opciones E2E_PORT=3217`; globalSetup limpia la
base, asi que hay que crear al menos un rival antes de mockear /opponents. ~15 s por corrida. Abiertos:

- 360x640 con nombre en dos lineas + mucho equipo: la tarjeta pasa 17 px bajo la barra (historial tapado). 667x375 cabe por 0,14 px.
- Nombre accesible del boton-tarjeta: ~60 palabras y el nombre del rival va despues de «Retrato... Racha... +3 niveles 12º hoy».
- Equipo e historial heredan negrita de .tarjeta-boton: «Armas:» no se distingue de los nombres.
- «12º hoy» sin decir de que; flecha ▲▼ a 10,5 px.

**Revision 2026-12-21 (worktree ../elbruto-xp-rival, PR #141, «Tu día» con rival del día gratis):** OK con cambios.
Metodo: `corepack pnpm dev` en el worktree (sin .env, usa los valores por defecto); si Prisma da «Unknown argument»,
falta `pnpm exec prisma generate` en apps/server del worktree. Script: crear peleon con fetch POST /api/brutes desde la
pagina (cookie de keeper), forzar estados con psql (fightsToday/lastFightDay, winnerId del Fight, keeperId). Impeccable
no ve la portada con sesion. Dejados en la base dev: Revisor4081, Revisor3132, Revisor4134. Abiertos:

- Sin peleas + gratis: «Mañana, más / Por hoy se acabó» arriba contradice el boton, que queda abajo del todo (y~1310 a 375).
- «contra él» fijo aunque el rival sea peleona (rival.appearance.gender disponible; usar segun()).
- Arena.tsx:79 «Todas gastan una pelea del día» deja de ser cierto si el rival del dia sale en la arena.

**Revision 2026-12-21 (worktree ../elbruto-portada-hero, portada de visitante con EscenaGolpe y formulario en el cartel):** NO APROBADO.
Metodo: servidor ya levantado, script suelto con fill/tap y `.ayuda` getBoundingClientRect contra innerHeight. Abiertos:

- El aviso de «Crear» va bajo el boton: a 360x640 y 390x664 queda fuera de la vista y nada desplaza hasta el.
- Nombre sin sexo: el aviso es el mismo texto que ya estaba (solo cambia a rojo), sin anillo al tocar y sin aria-describedby en los radios.
- El formulario queda fuera de `<main>` (en `.cabecera-debajo`); el salto a #contenido si funciona.
- .cabecera-nota sobre --madera: 5,93 (color-mix, computado como color(srgb): no dividir por 255).

**Revision 2026-12-21 (worktree ../elbruto-manejo-armas, armeria: casilla «Llevar al combate», solo dueno):** NO APROBADO.
Metodo: `build` de web + `start` del servidor con DATABASE_URL=.../camorra_e2e_manejo PORT=3292; peleon por la portada y armas/manejo
con psql (`weapons`, `manejo` jsonb). ~60 s los tres anchos. Impeccable no escanea la ficha (timeout de navegacion). Abiertos:

- El fallo al guardar sale en `.cuantas-lleva`, fuera de la vista en movil si se ha bajado; dice «Error interno» y sigue al reabrir.
- Si falla GET /manejo, no hay casilla ni aviso.
- Con todas en casa el probador sigue con un arma en la mano y la linea ya no dice como volver a llevarlas.
- La casilla no dice de que arma es; el status relee la instruccion en cada cambio.

**Segunda pasada 2026-12-21 (mismo worktree, fd9e173):** APROBADO con avisos. Cerrados: aviso al guardar, aviso al cargar, texto, nombre de la casilla. Los tres primeros de abajo
se arreglaron despues en el mismo PR (#147), con e2e o capturas, sin tercera pasada:

- El probador sigue armado con todas en casa: EscenaFicha.tsx:124 lee `arma` solo al montar, antes de que llegue GET /manejo.
- Elegir otra arma o cerrar con un guardado en curso se come el aviso de fallo (`guardar.reset()` en Brute.tsx:331 y 541).
- «Reintentar» desaparece mientras pide y el foco va a body.
- Ojo al probar: `armaVisible` elige la de mas alcance; usar una distinta de la vara para que la prueba distinga.

**Revision 2026-12-24 (worktree ../elbruto-puntos, rama feat/puntos-competencia, puntos en la competencia y +2 por ganarle al podio):** APROBADO con avisos.
Metodo: servidor ya levantado + storageState; page.route sobre `**/api/**` con nombres de 20 W, cinta y marca en todas las filas. Con `isMobile`
la ficha desbordada ensancha el lienzo a 390: medir la arena a 360 sin `isMobile`. Abiertos:

- «+2 puntos» (arena, recomendadas, final) se lee como el total; de verdad son XP + 2, y no se dice.
- «Bajó al primero» es ambiguo y el final dice «Le ganaste al primero».
- Arena movil a 360: «+2 puntos, está en el podio» pisa 6 px la figura.
- Competencia.tsx:46 sigue diciendo «Gana peleas atacando», sin puntos.
- Escalon y fila leen la marca en orden distinto; XP/experiencia mezclados.
