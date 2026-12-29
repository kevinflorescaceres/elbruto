---
name: Camorra
description: Peleas de taberna en papel y tinta, con la madera y el oro reservados para lo que se gana.
colors:
  tinta: '#241f1c'
  tinta-suave: '#4a3b2c'
  papel: '#ede3d0'
  papel-claro: '#f7efdc'
  papel-hondo: '#e2d3b6'
  madera: '#4a2f1c'
  oro: '#e4c07a'
  bronce: '#cc8d5b'
  plata: '#cfcdc6'
  pendiente: '#f07f1e'
  linea: '#8a7860'
  acento: '#7a3a3a'
  acento-hondo: '#5c2b2b'
  gana: '#3f5c3f'
  pierde: '#7a3a3a'
  vida: '#5f7245'
  pizarra: '#2f3a33'
  pizarra-marco: '#3b4840'
  tiza: '#f1ead8'
typography:
  display:
    fontFamily: 'Alegreya, Georgia, serif'
    fontSize: 'clamp(34px, 26px + 2.6vw, 56px)'
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: '-0.015em'
  headline:
    fontFamily: 'Alegreya, Georgia, serif'
    fontSize: '34px'
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: '-0.01em'
  title:
    fontFamily: 'Alegreya, Georgia, serif'
    fontSize: '25px'
    fontWeight: 800
    lineHeight: 1.15
  title-small:
    fontFamily: 'Alegreya, Georgia, serif'
    fontSize: '21px'
    fontWeight: 800
    lineHeight: 1.15
  cifra:
    fontFamily: 'Alegreya, Georgia, serif'
    fontSize: '44px'
    fontWeight: 800
  lead:
    fontFamily: "'Alegreya Sans', system-ui, sans-serif"
    fontSize: '19px'
    fontWeight: 400
  body:
    fontFamily: "'Alegreya Sans', system-ui, sans-serif"
    fontSize: '17px'
    fontWeight: 400
    lineHeight: 1.5
  body-small:
    fontFamily: "'Alegreya Sans', system-ui, sans-serif"
    fontSize: '15px'
    fontWeight: 400
  label:
    fontFamily: "'Alegreya Sans', system-ui, sans-serif"
    fontSize: '14px'
    fontWeight: 400
  label-titulo:
    fontFamily: 'Alegreya, Georgia, serif'
    fontSize: '14px'
    fontWeight: 700
  label-marca:
    fontFamily: 'Alegreya, Georgia, serif'
    fontSize: '12px'
    fontWeight: 700
  button:
    fontFamily: 'Alegreya, Georgia, serif'
    fontSize: '17px'
    fontWeight: 700
rounded:
  radio: '3px'
spacing:
  e-1: '4px'
  e-2: '8px'
  e-3: '12px'
  e-4: '16px'
  e-5: '20px'
  e-6: '24px'
  e-8: '32px'
  e-10: '40px'
  e-12: '48px'
  e-16: '64px'
components:
  boton:
    backgroundColor: '{colors.papel-hondo}'
    textColor: '{colors.tinta}'
    typography: '{typography.button}'
    rounded: '{rounded.radio}'
    padding: '8px 16px'
    height: '44px'
  boton-hover:
    backgroundColor: '{colors.acento}'
    textColor: '{colors.papel-claro}'
  boton-principal:
    backgroundColor: '{colors.acento}'
    textColor: '{colors.papel-claro}'
    typography: '{typography.button}'
    rounded: '{rounded.radio}'
    padding: '8px 16px'
    height: '44px'
  boton-principal-hover:
    backgroundColor: '{colors.acento-hondo}'
  boton-apagado:
    backgroundColor: '{colors.papel-hondo}'
    textColor: '{colors.linea}'
  tarjeta:
    backgroundColor: '{colors.papel-claro}'
    textColor: '{colors.tinta}'
    rounded: '{rounded.radio}'
    padding: '16px'
  campo:
    backgroundColor: '{colors.papel-claro}'
    textColor: '{colors.tinta}'
    typography: '{typography.body}'
    rounded: '{rounded.radio}'
    padding: '8px 12px'
  chip:
    backgroundColor: '{colors.papel-hondo}'
    textColor: '{colors.tinta}'
    typography: '{typography.body-small}'
    rounded: '{rounded.radio}'
    padding: '2px 8px'
  cartel:
    backgroundColor: '{colors.madera}'
    textColor: '{colors.oro}'
    typography: '{typography.label-titulo}'
    rounded: '{rounded.radio}'
    padding: '2px 8px'
  barra-superior:
    backgroundColor: '{colors.madera}'
    textColor: '{colors.oro}'
    height: '44px'
---

# Design System: Camorra

## Overview

**Creative North Star: "El tablero de la timba"**

Una mesa de apuestas en la trastienda de una taberna: madera oscura, fichas de oro y, encima, el papel
donde se apunta quién ganó y quién perdió. La interfaz es ese papel. Papel claro, tinta casi negra y
esquinas casi rectas, con el mismo trazo con el que se dibujan los peleones: la interfaz y el arte son
una sola pluma. La madera con letra de oro es el color de lo que se gana, y sale poco.

Los controles son piezas de la mesa: se ven recios, con borde de tinta, y se notan al tocarlos. Lo que
se pulsa tiene peso y se hunde. El resto se queda callado para que el combate sea lo que se mira. La
densidad es la de un juego de móvil que se abre desde un enlace: una columna, cifras en columna para
comparar de un vistazo y nada que obligue a leer instrucciones.

**Key Characteristics:**

- Papel y tinta en todo; madera y oro solo en la barra superior, el cartel de cada pantalla y los
  carteles de lo ganado.
- Bordes de tinta de 2 px y esquinas de 3 px en tarjetas, botones, campos y chips.
- Dos letras de la misma familia: Alegreya para títulos, cifras y botones; Alegreya Sans para leer.
- Un punto de corte para la app (48rem) y zonas de toque de 44 px.
- Las cifras que se presumen van a tiza en una pizarra: la única superficie oscura junto a la madera.
- Sin modo oscuro: el arte no lo tiene.

## Colors

Una paleta de papel envejecido y tinta, sacada del propio arte de los peleones, con un rojo de vino para
actuar y la madera y el oro para premiar.

### Primary

- **Rojo de vino** (acento): las acciones principales («Buscar pelea», «Crear») y el anillo de foco. Es
  uno de los colores de ropa que pueden llevar los peleones.
- **Vino hondo** (acento-hondo): el rojo de vino al pasar el ratón por un botón principal.

### Secondary

- **Madera de mostrador** (madera): la barra superior, el cartel con el título de cada pantalla y los
  carteles de lo ganado.
- **Oro de ficha** (oro): la letra sobre la madera (marca, enlaces de la barra, nombres en el
  escenario, podio del ranking) y la selección de texto.

### Tertiary

- **Verde de partida ganada** (gana) y **rojo de partida perdida** (pierde): solo en «Ganó» y
  «Perdió», siempre con la palabra.
- **Verde de vida** (vida): el relleno de la barra de vida, en el lienzo y en el marcador.

### Neutral

- **Tinta** (tinta): texto, bordes y contornos. Es el trazo del arte.
- **Tinta corrida** (tinta-suave): texto secundario, ayudas y detalle.
- **Papel de pliego** (papel): el fondo de la página.
- **Papel nuevo** (papel-claro): tarjetas y campos, lo que se apoya sobre la página.
- **Papel hundido** (papel-hondo): superficies hundidas: el lienzo del combate, el panel del retrato,
  las barras, los chips y el botón secundario.
- **Lápiz** (linea): bordes suaves, separadores y el estado apagado.

### La pizarra

- **Verde de pizarra** (pizarra), **marco** (pizarra-marco) y **tiza** (tiza): el fondo, el filete interior y la
  letra de las pizarras. Sobre ellas, la tiza apagada (`--tiza-suave`, al 78 %) es lo secundario y el oro, lo ganado.

### Metales

- **Bronce** (bronce), **plata** (plata) y oro: los escalones de la racha y las cintas del podio.

### Named Rules

**The Pendiente Rule.** El naranja (`--pendiente`) es solo para lo que al jugador le falta por hacer y puede pasar por alto, con botón de tinta. Hoy, los puntos sin repartir. Nunca para premiar ni decorar.

**The Cartel Rule.** La madera con letra de oro es el color de lo que se gana: la barra superior, el
cartel de la pantalla, los nombres en el escenario, el podio, el nivel al subir y la solapa activa (`.solapas`), que cuelga de ese cartel. Nunca decora. Las
rachas de victorias tienen dos escalones por debajo del oro: bronce (3 seguidas) y plata (5); el oro
queda para las 10. Así en el sello de racha (ranking y arena) y en la tablilla de la ficha.

**The Ganó-Perdió Rule.** El verde y el rojo de resultado solo aparecen en «Ganó» y «Perdió», con la
palabra y sobre un fondo tintado de su tono. No se usan como «correcto» o «error» en ningún otro sitio.

**The One Pen Rule.** No hay colores a pelo: todo sale de una variable de `:root`, y la tinta de la
interfaz es el trazo del arte (`TRAZO`). Un test falla si `tokens.ts`, `styles.css` y este archivo
dejan de coincidir.

## Typography

**Display Font:** Alegreya (con Georgia, serif)
**Body Font:** Alegreya Sans (con system-ui, sans-serif)

**Character:** Una serif caligráfica para lo que se grita en la taberna (títulos, cifras, botones) y su
hermana sans para lo que se lee con calma. Comparten esqueleto, así que el contraste es de voz, no de
estilo. Se cargan solo cinco pesos: 700 y 800 de Alegreya, 400, 500 y 700 de Alegreya Sans.

### Hierarchy

- **Display** (800, fluida entre 34 y 56 px): el título de la portada y de los momentos (subir de
  nivel, el final del combate), en un cartel.
- **Headline** (800, 34 px): el título de cada pantalla.
- **Title** (800, 25 px) y **Title small** (800, 21 px): secciones y tarjetas.
- **Lead** (400, 19 px): la frase que abre una pantalla.
- **Body** (400, 17 px, interlineado 1,5): texto corrido y botones. Fuera de las tarjetas, a 68
  caracteres por línea como mucho.
- **Body small** (400, 15 px): texto secundario, ayudas y chips.
- **Cifra** (Alegreya 800, 44 px, `--t-cifra`): las cifras a tiza de la cuenta atrás y de «Hoy, en números».
- **Label** (400, 14 px): cifras pequeñas, fechas y cabeceras de tabla.
- **Label titulo** (Alegreya 700, 14 px): los carteles pequeños y el «Ganó»/«Perdió».
- **Label marca** (Alegreya 700, 12 px, `--t-marca`): solo marcas dentro de una fila apretada, como el «Ganó»/«Perdió» y la racha cortada del aviso de peleas. Nunca texto corrido.
- El título del cartel de pantalla lleva una sombra de texto blanda (`0 2px 8px`) para despegarse de
  las tablas de madera: es la única sombra de texto del sistema.

### Named Rules

**The Escala Rule.** No se escribe un tamaño ni un espaciado a mano: si falta un paso, se añade a la
escala de `:root` y aquí. La escala es 12 · 14 · 15 · 17 · 19 · 21 · 25 · 34 · 44 · 56 px (el 12 solo para marcas, el 44 solo en la pizarra).

**The Columna Rule.** Las cifras que se comparan (estadísticas, ranking, marcador, fechas) van en
`tabular-nums`. Los títulos con `text-wrap: balance`, los párrafos con `pretty`.

## Layout

Una columna centrada de 52rem como mucho, con 16 px de margen lateral y 64 px de aire al pie. Cada
pantalla abre con el cartel de madera a todo lo ancho bajo la barra superior, y lo de debajo es papel. La ficha
es ancha (72rem) y la portada de quien llega abre con la plaza a todo lo ancho.

- **Un punto de corte, 48rem.** Por debajo, móvil; por encima, escritorio. Los demás son ajustes de una sola
  pieza: 22rem y 24rem (pantallas muy estrechas: sello «Beta», reproductor), 30rem (buscador de Mis peleones),
  40rem (pie y escena de la portada) y 60rem (portada de quien llega, con el cartel encima de la plaza).
  El combate mira además cómo se sostiene el teléfono: en vertical, los bichos van delante y la escena crece; tumbado
  (30rem de alto o menos), marcador, escena y controles llenan la pantalla.
- **Espaciado en múltiplos de 4** (4 a 64 px). Un título lleva más aire encima que debajo: 40 px sobre
  un h2 y 24 px sobre un h3.
- **Nunca scroll lateral.** El marcador y la ventana de combate miden 100vw; la página recorta con
  `overflow-x: clip` para no desplazarse por la barra de scroll.
- **Zonas de toque de 44 px** en todos los botones y en los enlaces de la barra, aunque se vean más
  pequeños.
- El hover solo existe con ratón (`hover: hover`): en táctil se quedaría pegado.

## Elevation & Depth

La profundidad viene del papel: lo hundido es `papel-hondo`, lo que se apoya encima es `papel-claro`
con borde de tinta. Sobre eso, lo que se pulsa es una pieza de la mesa: un canto de tinta de 2 px justo debajo,
como una tecla, y una sombra blanda corta que la despega del papel. Al pulsar, la pieza baja sobre su
canto y las dos sombras desaparecen. Las sombras suaves y largas quedan para lo que flota por encima
de la página, como la barra fija de confirmar.

La llevan todos los botones (`.boton`) y las tarjetas que se pulsan enteras (`TarjetaBoton`). «Opina»,
en la barra, tiene su propia versión: contorno de oro sobre la madera y un latido solo la primera vez. Los valores viven como variables en
`:root` (`--sombra-pieza`, `--sombra-pieza-alta`, `--sombra-pieza-pulsada`).

### Shadow Vocabulary

- **Pieza en reposo** (`--sombra-pieza`: canto de tinta de 2 px y una sombra blanda de 8 px debajo): un
  botón o una tarjeta que se pulsa.
- **Pieza levantada** (`--sombra-pieza-alta`, y `translateY(-1px)`): al pasar el ratón.
- **Pieza pulsada** (`--sombra-pieza-pulsada`, y `translateY(2px)`): al pulsar, en 60 ms, y la tarjeta
  elegida, que se queda abajo. Con `prefers-reduced-motion` no se desplaza: solo cambia la sombra.
- **Flota sobre la página** (`box-shadow: 0 -6px 14px -8px rgb(36 31 28 / 45%)`): la barra fija de
  confirmar, que se despega del contenido que pasa por debajo.
- **Cartel colgado** (`box-shadow: 0 6px 14px -6px rgb(36 31 28 / 45%)`): el cartel de la subida de
  nivel, que cuelga sobre el escenario.

### Named Rules

- **Pizarra** (`inset 0 0 0 3px var(--pizarra-marco)` y `--sombra-pieza`): el marco de la pizarra.

**The Se-Hunde Rule.** Lo que se pulsa tiene canto de tinta y se hunde sobre él al pulsarlo. Lo que no se
pulsa no lo lleva, y lo apagado tampoco: el canto promete que algo se puede tocar. Es una tecla, no un
bloque desplazado: nunca `4px 4px 0`.

**The Sin-Neblina Rule.** Nada de sombras blandas para dar "elevación" a tarjetas en reposo. La sombra
suave solo separa lo que flota (barras fijas, carteles colgados) de lo que pasa por debajo.

## Shapes

Casi todo es rectangular, con esquinas de 3 px: lo justo para que no corte, a juego con el trazo de los
peleones. El borde es siempre de tinta y de 2 px; el de 1 px en `linea` es para separadores y para las
barras de vida y experiencia. Redondo es poco: el punto de novedades, el círculo del «?» y el disco del emblema
en la medalla del sitio. Las excepciones a los 3 px son la pizarra (6 px, como un marco de madera) y las solapas
(4 px solo arriba).

## Components

### Buttons

Piezas de madera y papel que se pulsan.

- **Shape:** esquinas de 3 px, borde de tinta de 2 px, al menos 44 px de alto.
- **Principal:** rojo de vino con letra de papel nuevo, en Alegreya 700 a 17 px.
- **Secundario:** papel hundido con letra de tinta; con ratón encima vira a rojo de vino.
- **Hover / Focus:** el principal se oscurece a vino hondo; el foco es un anillo de 3 px en rojo de vino
  separado 2 px (en oro sobre la madera).
- **Canto:** `--sombra-pieza` en reposo; sube un píxel con el ratón y se hunde al pulsar
  (The Se-Hunde Rule).
- **Apagado:** papel hundido con letra y borde de lápiz, sin opacidad y sin canto: se ve en espera, no
  roto.
- **Enlaces que parecen botón:** `<Link className="boton">`, nunca un botón dentro de un enlace.

### Chips

- **Style:** papel hundido, borde de 2 px en lápiz y letra de 15 px. Nombran armas, mañas y bichos.

### Cards / Containers

- **Corner Style:** 3 px.
- **Background:** papel nuevo sobre el papel de la página.
- **Shadow Strategy:** ninguna en reposo; la tarjeta que se pulsa entera (`TarjetaBoton`) sigue
  The Se-Hunde Rule.
- **Border:** tinta, 2 px.
- **Internal Padding:** 16 px. Al elegirla, borde y anillo interior en rojo de vino sobre papel hundido,
  y hundida sobre su canto.
- **Mis peleones** (`TarjetaPeleon`, `.peleon-propio`, en «A pelear» de la portada y en su página): la misma tarjeta en
  el móvil y en el escritorio. A la izquierda, el busto (`Fighter` con `encuadre="busto"`) en un recuadro de papel
  hundido, con el nivel de pie; a la derecha, a todo el ancho, nombre, victorias y derrotas en cifras, cómo está hoy
  («Quedan 6 peleas hoy», «Mejora pendiente») y el botón. Los renglones son siempre los mismos, así que todas miden lo
  mismo. Un nombre largo achica su
  letra (`anchoNombre.ts`) en vez de bajar a otra línea.
  Con muchos, se ven seis, luego doce y luego todos («Ver 6 más»); buscando, todos los que coinciden.
  En la portada, dos como mucho: a quien le toca y otro con algo que hacer (antes, el de una mejora pendiente); la lista,
  solo en su página. Con uno solo, en el escritorio va a todo el ancho con el botón al lado.

### La pizarra

La pizarra de la taberna (`.pizarra`): verde oscuro, borde de tinta, filete interior de marco y cifras grandes a
tiza. En la ficha lleva las estadísticas y las rachas (a palotes, cada grupo con el metal del escalón que alcanza);
en la portada, la cuenta atrás y «Hoy, en números»; en «Cómo se juega», abre cada parte. Las cifras de la ficha se
tocan y se explican: el punteado bajo el nombre lo dice.

### Solapas

- **De madera** (`.solapas`): botones con las esquinas de arriba redondeadas sobre una raya de madera de 4 px. La
  activa es madera y oro y cuelga de la raya; las otras, papel hundido. 44 px de alto. Arena, Competencia y el editor
  de aspecto.
- **Pestañas** (`.pestanas`, armería): las de dentro de un modal, sobre una raya de tinta. No son las solapas.

### Editor de aspecto

- `EditorAspecto.tsx`: el peleón grande y, por solapas, casillas con **él mismo** con cada opción puesta (o el color, de
  44 px). Son radios de verdad, con nombre («Bigote»); la elegida lleva borde de tinta y un ✓ en la esquina. Solo se
  desplazan las casillas. En el móvil, cara y pelo se ven de cerca.
- Cada fila dice su título, lo que lleva puesto («Peinado Melena») y tiene su «Al azar», que siempre sale distinto. El
  del pie es «Todo al azar». El sexo no se sortea: son dos.
- **La ventana** sube desde abajo (380 ms) y se va por ahí (420 ms, con arranque suave): llena la pantalla del móvil, y con
  la salida corta de los demás modales parecía un corte.
- **«¿Queda así?»** (`.aspecto-confirmar`), antes de gastar el único cambio: su propia ventana sobre el editor a oscuras (velo
  al 82 %). El peleón solo, en grande y con su cartel, bajo un foco que se enciende mientras él cae (500 ms). Es la única
  ventana sobre otra que lleva escena: solo para lo que no tiene vuelta atrás.
- **Movimiento:** al elegir, el peleón da un bote (280 ms) y al sortearlo entero, media vuelta (420 ms); la solapa entra en
  200 ms. Al guardar, la ficha vuelve al escenario y él cambia ahí: polvareda, sale el nuevo y saca bola (`vestir`, en
  `escenaFicha.ts`). Con movimiento reducido, cambia sin más.
- Solo se ofrece lo que se dibuja distinto (`art/opciones.ts`): una variante nueva del arte entra también ahí.

### Pistas al tocar

- `PistaToque` (un sello, una cifra, una cinta) y `Ayuda` (un «?» de 44 px, tinta sobre papel y oro sobre madera):
  una frase en un popover nativo de papel claro, sin JS propio. Nunca dentro de un enlace, un `<label>` u otro botón.
  Varias reglas van en un modal; lo que frena o compromete al jugador, siempre a la vista.

### La competencia

- **El cajón** (`Cajon.tsx`): la plaza apagada con los tres primeros de pie en sus escalones, el 1.º en medio; un
  puesto sin dueño dice «Puesto libre». Debajo la lista: una sola pieza, sin huecos ni
  esquinas entre ellos. El ganador anterior va en una línea bajo la tabla, sin caja: encima parecía el primero de hoy.
- **Cinta** (`Cinta.tsx`): escarapela en bronce, plata u oro por el podio de ayer. Con «1.º ayer» al lado, o
  compacta (solo el dibujo) donde se confundiría con el puesto de hoy.

### La armería

Un modal con pestañas sobre una cuadrícula: armas y bichos como piezas, y mañas como naipes un poco torcidos, todos
con canto. Lo que no tiene es un hueco de borde discontinuo con el dibujo en negro apagado, sin canto; lo suyo que
se queda en casa, papel hundido con el dibujo a media tinta y borde entero; lo elegido, borde de vino. Debajo, la
cartela con lo que hace.

### La portada de quien llega

La plaza a todo lo ancho con una pelea en bucle (`HeroPortada.tsx`), que siempre se puede parar, y un cartel de
papel con el formulario: debajo de la escena en el móvil, pegado encima a la izquierda desde 60rem. Es lo único de
papel en la escena y lleva sombra de cartel.

### Inputs / Fields

- **Style:** papel nuevo, borde de tinta de 2 px, esquinas de 3 px, cursor en rojo de vino.
- **Focus:** el mismo anillo de foco que los botones.

### Modal

- **Modal único** (`Modal.tsx`): `<dialog>` nativo, papel claro con borde de tinta de 2 px, esquinas de
  3 px y `--sombra-pieza-alta`, sobre un velo de tinta al 55 %. Ancho máximo 520 px; en el móvil, 16 px de aire a
  cada lado. Cabecera con título, bajada opcional y equis de 44 px; cuerpo con scroll propio; pie fijo tras una
  línea: lo secundario a la izquierda, botón principal a la derecha. Abre arriba, con el foco en el título si es
  de lectura o en el primer campo si es un formulario. Se cierra con la equis, con Esc o al tocar fuera. Entra en 240 ms y se va por donde vino en 240, y solo entonces se cierra; quieto con movimiento reducido.
- **Dónde se usa:** novedades y aviso de peleas al entrar, Opina, «Crear el mío» en la ficha ajena, «Crear
  otro» en la portada (con uno solo) y en Mis peleones de quien ya juega y el final del combate. Ninguna ventana nueva monta su propio `<dialog>`.
- **Elegir rival** (`pages/Arena.tsx`, `.arena-modal`): hasta 960 px, sobre la página desde la que se abre (la
  ficha con el enlace directo) y con la dirección `/b/:slug/arena` («atrás» lo cierra). Tres tarjetas por fila; en el pie fijo, tus cifras a la izquierda y «Pelear contra X» a
  la derecha, apagado hasta elegir. En el móvil va centrado, con 8 px a los lados y alto fijo (43rem como mucho), y al cerrar se desvanece en el sitio (260 ms): bajo el
  título, con quién peleas; luego el carrusel (o la lista, con tus cifras arriba) y, en el pie, solo el botón. Las escenas de la página tapada se paran.
- **Final del combate** (`FinCombate.tsx`, `.fin-modal`): hasta 600 px. La cabecera es el cartel que cuelga en el
  lienzo («Gana X»; `.cartel-combate`, en HTML): papel hondo, filete doble con escuadras y rombos en las esquinas, título centrado
  en tinta a `--t-cartel` entre dos rombos («Ganaste», «Perdiste»), la racha y la crónica debajo. Si cambia uno de los
  dos carteles, cambia el otro. En su canto de arriba cuelga la **medalla** (`.fin-medalla`, 76 px, como el emblema del
  sitio): la cara de quien da título al cartel, riéndose sobre verde si ganó y con los ojos en cruz sobre rojo si perdió; en el 2v2,
  las dos. En la esquina, solo la equis. En el cuerpo, sobre papel, la barra de experiencia: pista de madera, lo que
  había en oro apagado y lo ganado en oro vivo.
- **El pie del final**, una sola columna en todos los anchos, igual al ganar y al perder y con **un solo botón rojo**
  (decidido el 2026-12-25). Primero lo que toca, a todo lo ancho (`.fin-accion`): «Revancha», en rojo, si te acaban de
  ganar, y «Buscar pelea», que es el rojo si ganaste. Debajo (`.fin-cuenta`), cuántas peleas quedan y **«Otros rivales»,
  plegado**: hasta tres recomendados en una lista sin cajas, con «Retar» como enlace. A la vista competían con lo que
  toca. Va a la izquierda, lejos de la columna de «Retar»: al abrir, el modal sube, y un doble toque gastaba una pelea.
  Ahí la revancha contra otro dice «Te ganó antes». Al final, los enlaces (`.fin-enlaces`): «Ver otra vez» y
  «Compartir» o «Copiar enlace», sin enlace aparte a la ficha del rival.
- Sin peleas y con la gratis sin usar, ese rival va a la vista en su fila, y su «Retar» es el rojo. Quien mira una pelea
  ajena y ya juega tiene ahí «Buscar pelea» con el suyo; quien llega sin peleón, el formulario de crear, sin pie y con los
  enlaces debajo. Solo ese caso se ensancha en escritorio (`.fin-ancho`, 940 px, dos columnas); los demás, 600 px.
- **Cómo llega:** vista hasta el final, el cartel del lienzo se queda 1 s con el ganador celebrando; se le va la
  letra y crece ahí mismo hasta ser la cabecera, con solo el título; asoma la cara y llegan la frase y el resto. Con «Ir
  al final» y al reabrir con «Resultado», cae entero y sin espera. Solo sube lo justo si no cabe en la ventana.
- **Con el teléfono tumbado**, el final va en dos columnas: el cartel a la izquierda, con la cara dentro, y lo demás a la
  derecha, con la equis fija en su esquina. **Si no cabe todo** (teléfono chico, ventana baja, letra ampliada), se
  desplaza el modal entero con la cara dentro (`data-justo`): se mide al abrir y al cambiar de tamaño, no con anchos fijos.
- **Subir de nivel**: la única secuencia larga (unos 3 s). La barra se llena, la recorre un destello, saltan
  chispas, el número rueda, cae el cartel «¡Nivel N!» y el botón «Elegir mejora» late una vez. Con movimiento
  reducido, todo quieto en su estado final.
- **El punto de más** (`.medidor-fin-extra`): si se pierde la gratis contra el rival del día, junto a «+N de
  experiencia», en la misma línea base (debajo si no cabe, sin nada en medio), cae «incluye +1 por dar la cara».
  Sin recuadro: las letras son un arcoíris que se desliza sin parar (5 s por vuelta), todo con la misma claridad
  para que se lea sobre el papel. Es la única excepción a la paleta. Con movimiento reducido, está quieto.
- **Crear un peleón** (`CrearPeleon.tsx`): escena arriba y formulario debajo. Las figuras no llevan «Hombre» ni
  «Mujer», que ya lo dicen los botones; tocarlas también elige. Quien llega por primera vez lo
  tiene a la vista, con la escena en el cartel; quien ya juega lo abre en el modal. Sin nombre, siluetas o
  los de muestra; con nombre, el hombre y la mujer que saldrían; al elegir, el elegido se desliza al centro en
  420 ms y el otro se desvanece en 200 ms (sin movimiento, si se pide reducido). Alto fijo: nada salta al escribir.
- **Opción** (`.opcion`): casilla de `--e-5` en el acento, con título en negrita y explicación apagada debajo;
  toda la fila es zona de toque (`--toque`).

### Navigation

- **Barra superior:** madera con borde inferior de tinta, al ancho de 72rem en todas las páginas, para que los
  enlaces no salten al navegar. La marca en Alegreya 800 a 25 px (19 px en el móvil) con espaciado de 0,04em, y el sello «Beta» en oro.
  Los enlaces van en oro y en Alegreya 700; la página en la que estás va subrayada (2 px).
  Los textos son fijos, no dependen del jugador. Lo de jugar va suelto: «Mis peleones» (marcado también en
  la ficha de uno tuyo), «Competencia» y «Ranking», con dos páginas en pestañas al pie del cartel: «Hoy» (todas las
  peleas del día) e «Histórico». Opciones es un modal con dirección propia, encima de lo que se esté viendo. Lo demás va en grupos que se despliegan en un cartel como
  el del menú del móvil: «Mi cuenta» (Mis logros, Opciones y entrar, o la sesión y la contraseña; sale también sin
  cuenta), «Ayuda» (Cómo se juega, Glosario, Novedades; cerrado, lleva el punto de novedades) y, el último,
  «Modos en pruebas» (2 contra 2 y los modos que empiecen como experimento: plegados, sin protagonismo).
- **Quien llega** (la portada sin peleones ni cuenta): la barra solo lleva la marca, «Entrar» y «Opina». Hay una
  sola cosa que hacer, crear el peleón, y los enlaces están en el pie de madera.
- **«Opina»** (bocadillo y contorno de oro) no va en la barra de escritorio: flota abajo a la derecha, en
  madera y de `--toque`, dentro del margen de la página. Si el margen no da para la palabra, solo el
  bocadillo. Por debajo de 60rem va en la barra, sin contorno (lo lleva el menú), de `--pieza-chica` con zona de toque `--toque`: abajo ya
  están la acción de la ficha y tu puesto del ranking. En el combate no sale hasta que se cierra el final
  (con su hueco guardado en la barra); si repites la pelea, se queda.
- **Por debajo de 60rem** (móvil y tableta) la barra es una fila: marca, «Opina» y la hamburguesa (44 × 44, «Menú» para el
  lector). El menú cuelga de la barra como un cartel de madera con la sombra de colgado; se cierra con
  Esc, al tocar fuera y al cambiar de página. El punto de novedades se cuelga de la hamburguesa
  mientras está cerrado. Los grupos van a la vista, sin botón: tras una raya de oro, bajo su nombre y en
  letra de cuerpo. Si no cabe en alto, se desplaza por dentro. Las secciones nuevas (Torneos, Ranked)
  entran en «Jugar», el primero.
- **Volver:** «← X» sube un nivel y es fijo, no depende de por dónde se llegó. Con dos niveles por encima
  (la ficha de un peleón tuyo) va la ruta, sin flecha y de lo general a lo particular: «Inicio › Mis
  peleones». La ficha de un rival no cuelga de «Mis peleones»: solo «← Inicio». La página
  principal se llama siempre «Inicio», y a ella lleva también la marca.
- **Pie de cada página:** «Condiciones y privacidad» y «Escríbenos», en tinta suave sobre papel, tras una línea
  fina: lo que no está en la barra. El pie de madera con todos los enlaces es solo para quien llega.
- **El foco al navegar:** pasa al contenido de la página nueva (`useRecibirFoco`), salvo que ella lo ponga en lo suyo.
- **Saltar al contenido:** primer elemento de cada página, visible solo con el foco del teclado.

### El cartel

El rótulo de madera con letra de oro: el título de cada pantalla (a tamaño display, en la franja de
madera) y, en pequeño, los nombres en el escenario, el podio del ranking y el nivel al subir.

### Esperas

- **La forma de la página, sin datos** (`Esqueleto.tsx`): huecos del color del texto al 18 %, dentro de las
  clases de la página de verdad, para que nada salte al llegar. Nada de «Cargando…» suelto ni de ruedas.
- Lo que ya se sabe se pinta de verdad (título, vuelta). Sin adornos propios: una espera no es una escena.
- Sale a los 300 ms y late despacio; con «reducir movimiento», quieta. El lector oye «Cargando…».
- Antes de la app, `index.html` pinta la barra con la marca sobre el papel. Si cambia la barra, cambia ahí.

### El marcador y el escenario

El combate vive sobre papel hundido, con la barra de vida en verde de vida. Los textos del lienzo usan
las dos Alegreya y la tinta de la paleta.

En el 1v1, el nivel es una **medalla** (`MedallaNivel`, 24 px) junto al nombre, hacia el centro. Su silueta cambia y se
complica al subir: disco, hexágono (3), octágono (5), escudo (8), escudo dorado (12), estrella (16), estrella dorada (21)
y sol (26). No sigue el bronce, plata y oro de las rachas y el podio: el oro es un adorno de los niveles altos. No es más
alta que el nombre: el marcador se queda lo más bajo posible.

Cada combate pasa en un sitio con nombre (`art/escenarios.ts`, ocho, elegido por la semilla). La cámara
está un poco alzada: el fondo acaba en y = 262, por encima de los pies (357), y el suelo es un plano que
fuga hacia el centro, con las paredes de lado en escorzo en las salas. Cada sitio sigue su suelo por debajo del
lienzo (`delante`), para el encuadre alto del teléfono en vertical. No es isométrico: el combate pasa
en un eje. Cada peleón y cada bicho lleva una sombra de tinta al 22 % en el suelo. Los objetos del suelo
también. Los detalles del decorado (telarañas, halos de lumbre, charcos, estrellas, pájaros) van sin
contorno de tinta, en tonos de su escena o con `alfa`, y nunca detrás de una cabeza: se ven si se buscan.

Mientras entra el reparto, arriba en el centro, la medalla del sitio: el mismo cartel en HTML, más chico, con el
nombre y el emblema en un disco de papel montado en el canto de arriba, pegada al techo para no tapar las caras. Pasa el relevo al cartel de apertura. Ni madera ni oro: el sitio no se gana (The Cartel Rule).

## Do's and Don'ts

### Do:

- **Do** sacar cada color, tamaño y espaciado de una variable de `:root` (The One Pen Rule, The Escala
  Rule).
- **Do** poner borde de tinta de 2 px y esquinas de 3 px a todo control y tarjeta.
- **Do** dar canto de tinta (`--sombra-pieza`) a lo que se pulsa y hundirlo al pulsar (The Se-Hunde Rule).
- **Do** acompañar «Ganó» y «Perdió» siempre con la palabra, nunca solo con el color.
- **Do** respetar `prefers-reduced-motion`: sin latidos ni desplazamientos, el estado se ve igual.

### Don't:

- **Don't** usar madera y oro para decorar: son el color de lo que se gana (The Cartel Rule).
- **Don't** usar verde o rojo fuera de los resultados.
- **Don't** dar sombras blandas a tarjetas en reposo (The Sin-Neblina Rule).
- **Don't** añadir otro punto de corte: el de la app es 48rem.
- **Don't** hacer modo oscuro sin rehacer antes el arte.
- **Don't** copiar nada de El Bruto: ni su paleta, ni su composición de pantalla, ni su diseño de
  personaje (plan.md §11).
