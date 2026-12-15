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

**Revision 2026-12-14 (worktree ../elbruto-portada, rama feat/portada-diaria, portada con sesion):** APROBADO con avisos.
Servidor de prod local en :3300 guarda index.html en memoria: tras un rebuild sirve un JS que da 404 (pagina en
blanco). Truco: en Playwright servir `/` y `/assets/*` desde apps/web/dist con ctx.route (script lib.cjs en el
scratchpad). Impeccable detect sobre esa URL da exit 0 con la pagina en blanco: no cuenta como pasada.
Avisos abiertos: boton unico lleva al peleon con mas peleas y «Tu dia» habla del mejor colocado (otro);
CTA a 1031-1394 px en movil; fila propia fuera del top sin separacion ni «Tu peleon» (en /ranking va en
.rk-propia); «El ranking de siempre» 17 px de alto; «Mis peleones» en la nav lleva a «Hoy en la calle»;
sin peleas aun promete «N victorias mas»; «se cierra en ya mismo».

**Revision 2026-12-14 (rama feat/bar-porteno-modal, Modal.tsx unico, PR 2a de «Bar porteno»):** NO APROBADO.
Liston: apps/web/.impeccable/design-full.md («### Modal» y «## Liston de calidad por pantalla»). Vite :5173 sin API;
/dev/combate/:semilla (y ?modo=2v2) sirve sin datos; mockear `**/api/me` con brutes:[] saca el «¿Y tu?».
Impeccable detect en /dev/combate da exit 1 (timeout de navegacion: el lienzo no deja networkidle) y no ve modales cerrados.
Contraste: oro sobre pizarra 4,30 (vale solo como texto grande/icono); crema/pizarra 7,83; madera/crema 6,23.
Abiertos: «¿Y tu?» en el modal a 360: Hombre/Mujer tapa 29 px de «Crear» (.campo-nombre, form 256 px);
foco a body al cerrar el final (el abridor «Ir al final»/«Ver el resultado» se desmonta) y tras «Ver la pelea
otra vez»; Opina enviado: foco a body con el dialogo abierto y «Recibido» sin role=status; enlaces de novedades
17/26 px (sigue de 2026-12-03); «Ver el resultado» visible durante la repeticion.

**Revision 2026-12-14 (misma rama, fin de combate «Medidor» con FinCombate/MedidorFin):** APROBADO con avisos.
/dev/combate/42?dueno=sube|gano|perdio|agotado|visita siembra la cache (no hace falta mockear me). Para fotogramas
de la secuencia: pausar document.getAnimations() y fijar currentTime. Cerrados de la revision anterior: foco al
cerrar (va a «Resultado») y tras «Ver la pelea otra vez» (va a Pausa); Hombre/Mujer del «¿Y tu?»; «Ver el resultado».
Abiertos: chispas con fill both dejan .modal-cuerpo con scroll lateral (+55 px a 360, +47 a 1440) y ese cuerpo
entra en el orden de Tab; clip-path de .medidor-fin-nuevo en % de su propio ancho (lo ganado se ve 3-4 veces mayor);
en el movil el Tab del pie va «Ver la pelea otra vez» antes que el dorado (column-reverse); chispas casi invisibles.
Contraste: suave/pizarra 6,53; oro-claro/pizarra 6,05; tinta/oro 7,02. Cabe sin scroll incluso a 360x640.

**How to apply:** revisar si siguen abiertos antes de repetirlos.

**Revision 2026-12-14 (rama feat/bar-porteno-letrero, PR 2b: Letrero, Medidor, vida del marcador):** APROBADO con avisos.
Vite :5173 con API real en :3000; /b/zorra-bravia sirve sin mock (xp 0: mockear `**/api/brutes/zorra-bravia` con xp>0).
Ficha a 360: la ventana es sticky arriba y «Buscar pelea» abajo; un fullPage la deja mal, hacer scrollTo y captura de vista.
body.scrollWidth de la ficha 430 a 360 por SPAN.pista ocultas (previo; html no hace scroll).
Impeccable: bounce-easing (advisory) en cada .letrero; ficha da exit 1 (timeout de navegacion).
Abiertos: foco del glosario en el h2 sale en madera-honda (.letrero redefine --acento, styles.css:532), 1,2:1 con el muro;
en la ficha Armas/Manas/Bichos/Rachas no cuelgan y «Peleas» si (Letrero tiene prop cuenta sin usar);
«Peleas» en grid de 32 px: 96 px arriba, 63 abajo; primer letrero tras la cabecera ~120 px de muro vacio;
Medidor se lee dos veces (texto + role=img); XP a 360 se parte y la cifra queda a la izquierda (vida a la derecha).

**Revision 2026-12-14 (rama feat/bar-porteno-ventana, PR 2c: Ventana.tsx, bahia, marco de la ficha):** APROBADO con avisos.
Portada de visitante = contexto nuevo sin cookies en :5173 (no hace falta mock). Para medir "antes" sin tocar el repo:
addStyleTag que quita padding/min-height de .ventana y devuelve al .escenario padding 20/16/12. Postigos: pausar
document.getAnimations() y fijar currentTime (ms incluyen el delay). Impeccable: exit 0 aun con hallazgos; nuevo
advisory shape-assembled-illustration (la bahia, placeholder hasta el reboot de escenarios) y hard-offset-shadow.
Abiertos: a 360x740 el campo del nombre bajo 29 px (top 714 -> 743, queda fuera de la primera pantalla; .ventana-vista
min-height 11rem + 24 px de marco); ficha movil: banda pegada 339 -> 363 px y scroll-margin-top calc(30svh+7rem) no
suma el marco (Shift+Tab deja 29 px de la pieza bajo la banda); en franjas anchas (740) el slice xMidYMax solo ensena
mar y barco, y a 360 nunca se ve el cielo de la hora; la luna/sol (cy 190) queda tras el cerro; ficha apaisada: cartela
708 px bajo escena 417 (previo).

**Revision 2026-12-14 (rama feat/bar-porteno-carga, Esqueleto.tsx, arranque en index.html, lazy + Suspense):** APROBADO con avisos.
Prod local :3311 (no pararlo). Metodo que funciono: CDP Page.startScreencast + emulateNetworkConditions (1200 ms,
4e5 B/s) y PerformanceObserver layout-shift con previousRect/currentRect; frames distintos por tamano de jpg; ffmpeg
hstack para mirarlos (no hay ImageMagick). Combate con datos: /fight/cmwulu1te000dch49fglkkjuo (peleon duote).
Abiertos: ficha y combate en frio enseñan arranque -> vacio -> esqueleto -> vacio -> esqueleto (Esperando y el de la
pagina son nodos distintos, el asoma de 300 ms se repite); foco del «Saltar» se pierde a body al cambiar Esperando por la
pagina y en /fight al llegar los datos (VistaCombate monta otra Pagina); con letras de reserva la barra se parte (360:
menu a 2a fila; 1280: Opina a 2a fila durante ~2,6 s) y todo baja 34-44 px (CLS 0,37-0,5 por salto); /ranking: tiras
del esqueleto empiezan ~150-180 px mas arriba que las filas (letrero dentro de main, la cabecera real va fuera);
ficha 1280: esqueleto en columna estrecha y corto, la real es ancha (CLS 0,81 con el pie); el arranque sale sobre el
fondo por defecto y cambia al de la hora al llegar el JS.

**Revision 2026-12-14 (rama feat/bar-porteno-ficha, .ficha-izq sticky + .ficha-desliza con scroll propio):** APROBADO con avisos.
Sesion: POST /api/account/login desde page.evaluate con la cuenta local que da quien llama, y guardar storageState.
Peleon propio para probar: pancho-mordisco (sin historial local: mockear su GET .../fights con el de asdghhh).
Rachas: mockear GET /api/brutes/asdghhh anadiendo rachas {mejorRacha, matagigantes, mejorMatagigantes, domina, bestiaNegra}.
Impeccable: exit 0; advisories hard-offset-shadow, rayas y low-contrast 4,4 en el boton Opina de la barra.
Abiertos: dueno a 1280x680/720, 1366x768, 1536x730: la columna quieta pasa del alto de la ventana (zona de 250 px,
se ven 155-243) y el final de la lista queda bajo el pliegue; 1024x600 dueno: «Buscar pelea» en y=731 (escena 436 px
a todo el ancho); desafio del visitante solo tras ~1100 px de scroll interno; «¿Y tu?» h2 frente a «Desafiar» h3;
en el movil el rotulo del gesto («Revire») queda cortado arriba de la escena (previo).
Vueltas siguientes (mismo dia): reservas por caso con --reserva; foco de la region arreglado (sin mascara en
:focus-visible). Cartela flotante sobre el pie del escenario: abiertos que tapa del torso para abajo (52 % del alto
a 1280 y 360), Escape con el foco en la equis deja el foco en body, al elegir un bicho a 1280x800 la columna ya se
solto (escena top -125). «¿Y tu?» en modal: bien (foco al campo, Escape vuelve al boton). /hoy: .hoy-destacada solo
sale con destacadas; mockear GET /api/hoy con destacadas [{id,tipo,ganador{name,slug,level},perdedor,racha}].
Vueltas 5-6 (barra fija desde 48rem, cabecera en la columna, cartela en flujo, letreros con clavo en portada):
abiertos al cierre: con cartela abierta la zona sale de la columna y de la ventana (sticky, min 8rem); suelta
(visitante 1366x768) .ficha-desliza mide 0 y el historial pisa el pie; peleon aun recortado (penacho/pies) a 2,4:1.
Ojo: mi calculo de contraste en el navegador no entiende color(srgb 0-1) (sale de color-mix): convertir a mano.

**Revision 2026-12-14 (rama feat/bar-porteno-recorte, encaje del canvas 600x500: recorte max 15 % + contain con bandas CSS):** APROBADO con avisos.
Peleones de prueba en la base local: prueba-ficha-mo6y (cresta, 2 bichos), rata-de-popa-zz (mujer con mono),
zurdo-de-santa-cruz-12 (3 bichos). Retrato quieto: retener con page.route(/pixi|EscenaFicha/) hasta capturar.
Costura: analizar pixeles de la captura en el navegador (canvas getImageData), no a ojo. Impeccable en /b/*: exit 1 (timeout).
Cerrado: peleon recortado a 2,4:1 (ahora se ve y 41-466, cresta y bicho de delante enteros); colores de banda exactos.
Abiertos: rotulo del gesto («Chaira», «Pies Ligeros») sube a y~40 y sale cortado por arriba en todos los tamanos
(escenaFicha.ts:390-394); retrato SVG quieto mas alto que el lienzo (max-height 70 % no resuelve): solo cabeza y pecho,
sin suelo (previo); 960x800 visitante: lienzo 163 px, escala 0,38 (menor que a 360); filete del canvas algo mas blando
que el de la banda (halo de 1 px de dispositivo a DPR 2; resolucion() mide el lienzo, no lo dibujado).

**Revision 2026-12-14 (worktree ../elbruto-mis-peleones, rama feat/bar-porteno-mis-peleones, filas en movil + «Ver los N»):**
NO APROBADO (por un fallo previo). Vite :5180 con API :3000; cuenta prueba@camorra.local / peleones123 (12 peleones, todos con
6 peleas y 2 con mejora): para «Vuelven en» mockear `**/api/me` con fightsLeftToday 0. En headless «Avísame» no sale (push sin
servidor/soporte): inyectar el boton o el texto en .peleon-accion para medir. Scripts en scratchpad/ux (r/s/f/g.cjs).
Abiertos: anillo de foco de .boton.principal en crema (styles.css:2148) sobre tarjeta crema = 1:1 (previo, tambien escritorio);
tras pulsar «Avísame» el texto largo va en la columna auto y estruja «Vuelven en» a 1 palabra por linea a 320;
«Vuelven en 3 / h 24 min.» y «Quedan / 6 hoy» se parten a 320; «peleas» oculto con display:none tambien para el lector.
Bien: retrato 56, toques 44, sin scroll lateral, «Ver los 12» lleva el foco al 11.º, busqueda muestra todos.

**Revision 2026-12-14 (rama feat/bar-porteno-ficha-movil: barra pegada en el movil 60 px, escena suelta, cartela como hoja fija abajo):** APROBADO con avisos.
Vite :5174 (no pararlo). Dueno: crear peleon en la portada (Hombre + nombre + Crear) y guardar storageState; «Buscar pelea»
sale deshabilitado hasta copiar el enlace. Combate real: /fight/cmxnkmn5r0005m149yrikrw0e (cabe a 320x568). Clave de novedades:
`camorra:novedades-vista` (singular). Impeccable: /glosario exit 0 (solo rayas); /b/* exit 1 (timeout).
Comprobado bien: barra 60 px una fila (Beta oculto a 320), sin scroll lateral en html, menu y modales sobre la barra, hoja no
tapa piezas al tabular, equis/Escape/fuera cierran y el foco vuelve a la pieza, escritorio igual.
Abiertos: enlace «Todas las armas, manas...» (tras la coleccion) queda bajo .ficha-accion/la hoja al tabular (sin scroll-margin);
summary «Que mide cada columna» del glosario queda bajo los saltos (scroll-padding no suma --glosario-saltos; previo);
a 412x915 asoma una franja de «Buscar pelea» sobre la hoja; Opina de la barra 34 px de alto.

**Auditoria de huecos 2026-12-14 (staging, worktree ../elbruto-integracion dcf5300, para el lanzamiento 2026-12-16):**
Sesion en staging sin cuenta: POST /api/brutes desde page.evaluate da cookie de keeper (registrar pide confirmar por correo:
no se puede con example.com). 4 peleas por API con /opponents + POST /fights dan nivel 2 con mejora pendiente.
Peleones de prueba en staging: audito-i0u4, auditora-wtyu (storageState en scratchpad, efimero). Lienzo del combate en
headless: lanzar Chromium con --use-angle=swiftshader --enable-unsafe-swiftshader. Combate publico: /fight/cmxmmckmv00cv30adl50ahy7x.
/api/2v2 vacio en staging: /2v2/:id y la eleccion de parejas no se pudieron ver. Impeccable: solo rayas y hard-offset-shadow; /fight exit 1.
Pendiente Bar porteno al cierre: combate (sin aparato: barras a sangre, sin medallones, titulo «X contra Y», reproductor de texto,
narracion suelta); ranking parcial (filas 44 px en un panel crema, «cartel» cuadrado de 24 px en vez de medalla 40, sin clave,
sin mini figura, cabecera en movil); mejora de nivel y arena parciales (tarjetas crema, sin tira/clave); lectura sin panel/tiras;
botones dorados 45-49 px (pide 64) y Abril 22; campos sin bloque de clave; contenedor 52rem (pide 73,75).
Bug grave Mis peleones movil (#119): .peleon-accion max-width 55% se resuelve contra la columna 3 (73 px) y «Buscar pelea»
desborda a la izquierda tapando «Quedan 6 hoy» (320/375/430). Latido de Opina: .boton.opinar-barra.latir gana en
especificidad a la regla de reduce (styles.css:2047 vs 2091). Siguen <44: «← Volver/Portada» 17, Opina 34, summaries 23/31,
Denunciar 35, enlace 2V2 29 de ancho, checkboxes de Opciones 20.

**Revision 2026-12-14 (rama fix/bar-porteno-mis-peleones-boton, f05a16b: boton sobre «Quedan N hoy»):** APROBADO.
Vite :5174 + API :3000, cuenta prueba@camorra.local (12 peleones, todos con 6). Agotado sin tocar la base: route
`**/api/me` con fightsLeftToday 0 (los agotados van al final de la lista); «Avisame» necesita route `**/api/push/clave`
con clave no nula y addInitScript que fije Notification.permission 'default' (headless da 'denied' aun con permissions).
Movil: boton-texto 8 px; agotado texto-boton 4 px. Avisos abiertos: en escritorio «Mejora pendiente» va encima del
boton y «Quedan» debajo (orden distinto); comentario viejo Home.tsx:133-134 («la accion a la derecha»).

**Revision 2026-12-15 (misma rama, PR #120, 00aa4e1 y 51f8004: escenario pegado en el movil y toques de 44):** APROBADO con avisos.
Estrenar ropa: route `**/api/brutes/<slug>` con pendingOutfit true. Latido de Opina: solo con contexto virgen y la primera
carga directa a la pagina (cualquier visita previa pone `camorra:opinar-visto`). Cerrados: 2v2, summaries, Denunciar, latido.
Abiertos: «tocando fuera» ya casi no cierra la hoja (la escena pegada cuenta como dentro, Brute.tsx:243); a 320x568 las
tarjetas de manas (200 px) no caben entre escena y pie al tabular (Shift+Tab tapa hasta 42 px); texto fantasma a traves del
fondo al 92 % bajo el marco; visitante: barra en 2 filas 768-786 (antes 768-772); previo: .estrenar-ropa se sale 16 px a 320.
Opina sigue en 34 px de alto.
