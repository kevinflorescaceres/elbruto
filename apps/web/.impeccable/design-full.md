---
name: Camorra
description: Un bar porteño de Valparaíso con la bahía por la ventana; tiras crema a máquina sobre pizarra y madera, y oro para la acción de cada pantalla.
colors:
  tinta: '#241f1c'
  tinta-suave: '#55585a'
  crema: '#ede3cc'
  suave: '#c9d3d2'
  pizarra: '#33454e'
  pizarra-honda: '#24323a'
  noche: '#232a31'
  carbon: '#2a2420'
  carbon-claro: '#3d342c'
  clave: '#2f4a5e'
  clave-honda: '#1b2c38'
  madera: '#6b4a2e'
  madera-honda: '#3b2519'
  filete: '#c9a14a'
  oro: '#d8a046'
  oro-claro: '#f0c36a'
  oro-hondo: '#8f6627'
  plata: '#c9c3b6'
  bronce: '#c08a58'
  oxido: '#b5483a'
  pierde: '#9a4a35'
  gana: '#2f5f3a'
  cadena: '#a59a86'
  cadena-honda: '#5c554a'
typography:
  display:
    fontFamily: "'Abril Fatface', Georgia, serif"
    fontSize: 'clamp(30px, 22px + 2.4vw, 46px)'
    fontWeight: 400
    lineHeight: 1.05
  headline:
    fontFamily: "'Abril Fatface', Georgia, serif"
    fontSize: '34px'
    fontWeight: 400
    lineHeight: 1
  title:
    fontFamily: "'Abril Fatface', Georgia, serif"
    fontSize: '28px'
    fontWeight: 400
    lineHeight: 1
  title-small:
    fontFamily: "'Abril Fatface', Georgia, serif"
    fontSize: '22px'
    fontWeight: 400
    lineHeight: 1.1
  cifra:
    fontFamily: "'Abril Fatface', Georgia, serif"
    fontSize: '34px'
    fontWeight: 400
    lineHeight: 1
  body:
    fontFamily: "'Courier Prime', 'Courier New', monospace"
    fontSize: '17px'
    fontWeight: 400
    lineHeight: 1.5
  body-small:
    fontFamily: "'Courier Prime', 'Courier New', monospace"
    fontSize: '15px'
    fontWeight: 400
    lineHeight: 1.45
  dato:
    fontFamily: "'Courier Prime', 'Courier New', monospace"
    fontSize: '18px'
    fontWeight: 700
    lineHeight: 1.25
  campo:
    fontFamily: "'Courier Prime', 'Courier New', monospace"
    fontSize: '22px'
    fontWeight: 700
    lineHeight: 1
  rotulo:
    fontFamily: "'Fjalla One', 'Arial Narrow', sans-serif"
    fontSize: '15px'
    fontWeight: 400
    lineHeight: 1
    letterSpacing: '0.14em'
  rotulo-chico:
    fontFamily: "'Fjalla One', 'Arial Narrow', sans-serif"
    fontSize: '13px'
    fontWeight: 400
    lineHeight: 1
    letterSpacing: '0.1em'
  boton:
    fontFamily: "'Abril Fatface', Georgia, serif"
    fontSize: '26px'
    fontWeight: 400
    lineHeight: 1
  boton-secundario:
    fontFamily: "'Fjalla One', 'Arial Narrow', sans-serif"
    fontSize: '16px'
    fontWeight: 400
    lineHeight: 1
    letterSpacing: '0.1em'
  marca:
    fontFamily: "'Alfa Slab One', Georgia, serif"
    fontSize: '34px'
    fontWeight: 400
    lineHeight: 1
rounded:
  tira: '3px'
  letrero: '4px'
  tecla: '8px'
  boton: '10px'
  panel: '12px'
  pildora: '999px'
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
  boton-dorado:
    backgroundColor: '{colors.oro}'
    textColor: '{colors.tinta}'
    typography: '{typography.boton}'
    rounded: '{rounded.boton}'
    padding: '18px'
    height: '64px'
  boton-secundario:
    backgroundColor: '{colors.carbon-claro}'
    textColor: '{colors.crema}'
    typography: '{typography.boton-secundario}'
    rounded: '{rounded.tecla}'
    padding: '12px 20px'
    height: '44px'
  tecla:
    backgroundColor: '{colors.pizarra-honda}'
    textColor: '{colors.crema}'
    typography: '{typography.rotulo}'
    rounded: '{rounded.tecla}'
    padding: '16px 10px'
    height: '52px'
  tira:
    backgroundColor: '{colors.crema}'
    textColor: '{colors.tinta}'
    typography: '{typography.dato}'
    rounded: '{rounded.tira}'
    padding: '8px 12px 8px 64px'
  tira-clave:
    backgroundColor: '{colors.clave}'
    textColor: '{colors.crema}'
    typography: '{typography.rotulo}'
    width: '52px'
  panel:
    backgroundColor: '{colors.pizarra}'
    textColor: '{colors.crema}'
    rounded: '{rounded.panel}'
    padding: '22px'
  panel-hondo:
    backgroundColor: '{colors.pizarra-honda}'
    textColor: '{colors.crema}'
    rounded: '{rounded.panel}'
    padding: '18px'
  campo:
    backgroundColor: '{colors.crema}'
    textColor: '{colors.tinta}'
    typography: '{typography.campo}'
    rounded: '{rounded.tira}'
    padding: '14px'
  letrero:
    backgroundColor: '{colors.oro}'
    textColor: '{colors.tinta}'
    typography: '{typography.title}'
    rounded: '{rounded.letrero}'
    padding: '10px 20px 12px'
  marca:
    backgroundColor: '{colors.oro}'
    textColor: '{colors.tinta}'
    typography: '{typography.marca}'
    rounded: '{rounded.letrero}'
    padding: '10px 22px 12px'
---

<!--
Sistema «Bar porteño», aprobado el 2026-12-13 (Fase 0.3) y aplicado por partes en la 0.4: la base
(tokens, letras, fondo de la hora, botones, tiras, campos, barra y marca) va primero; los componentes
propios (letrero colgado, medidores, ventana del peleón, modal único) y cada pantalla, en PRs
siguientes. Fuente y maquetas: docs/superpowers/specs/2026-12-13-direccion-bar-porteno/.
-->

# Design System: Camorra

## Overview

**Creative North Star: «El bar porteño»**

Un bar de Valparaíso a media tarde: muro gastado, ventana a la bahía con los cerros y el ascensor, piso de
baldosas a cuadros, letreros de lata colgados de cadenas, el espejo pintado y la pizarra. Es una cantina
chilena de hoy, no una taberna de época. La interfaz es lo que hay sobre la barra: tiras de papel crema
escritas a máquina, paneles de pizarra con marco de madera y filete dorado, y botones gruesos que se hunden
como teclas de rocola.

La página es oscura y cambia con la hora del teléfono. Lo claro es lo que se lee: las tiras crema. El
peleón vive en una ventana con marco de madera, con la bahía detrás. El oro marca la acción de cada
pantalla y lo que se gana; nada chillón, nada rosado.

El tono es socarrón y seco, como la voz de `PRODUCT.md`. Nada de caricatura de pobreza ni de lo infantil:
los objetos del bar están cuidados y gastados por el uso, no rotos.

**Key Characteristics:**

- Fondo oscuro con grano y manchas de pintura, que sigue la hora (amanecer, azulejo, atardecer, noche de
  puerto) o queda fijo si se elige en Opciones.
- Tiras crema con un bloque de color a la izquierda: la unidad de contenido de todo el juego.
- Paneles de pizarra con doble borde: madera, filete dorado y tinta.
- Cuatro letras: Abril Fatface (letrero), Courier Prime (a máquina), Fjalla One (rótulos) y Alfa Slab One
  (solo la marca).
- Un solo botón dorado por pantalla, grueso y con canto, que se hunde al pulsar.
- Letreros de sección colgados de cadenas, que se columpian al aparecer.
- Movimiento con un momento propio (la apertura de la portada) y el resto sobrio; quieto con «reducir
  movimiento».

## Colors

Pizarra azul, madera y crema sobre un fondo de noche; oro moderado para actuar y premiar, rojo óxido
solo para la vida y para perder.

### Primary

- **Oro de letrero** (oro, `#d8a046`): el botón dorado (la acción de la pantalla), los letreros de
  sección, la barra de experiencia, la medalla del primer puesto, la marca y el anillo de foco sobre
  oscuro. Con **oro claro** (`#f0c36a`) arriba hace el degradado del botón, y **oro hondo** (`#8f6627`) es su
  canto.
- **Filete dorado** (filete, `#c9a14a`): la línea fina de los marcos (paneles, ventana, medallones,
  medidores). Es una línea, nunca un relleno.

### Secondary

- **Pizarra** (pizarra, `#33454e`) y **pizarra honda** (pizarra-honda, `#24323a`): los paneles; la honda,
  para los que contienen listas (ranking, colección, historial) y para las teclas en reposo.
- **Azul de clave** (clave, `#2f4a5e`; **clave honda**, `#1b2c38`): el bloque de la izquierda de cada tira
  y del campo. Dice qué es la tira (un número, una inicial, un icono).
- **Madera** (madera, `#6b4a2e`; **madera honda**, `#3b2519`): marcos de la ventana y de los paneles, y el
  zócalo de la escena. **Sin fondos de tablas de madera** en ninguna superficie.

### Tertiary

- **Rojo óxido** (oxido, `#b5483a`): el relleno de la barra de vida. No es color de texto (4,2:1 sobre
  crema).
- **Perdió** (pierde, `#9a4a35`, 4,8:1 sobre crema) y **Ganó** (gana, `#2f5f3a`, 5,8:1): solo en los sellos
  de resultado, siempre con la palabra.
- **Plata** (`#c9c3b6`) y **bronce** (`#c08a58`, 5,4:1 con tinta): segundo y tercer puesto, y los escalones de racha por
  debajo del oro.

### Neutral

- **Tinta** (tinta, `#241f1c`): el texto sobre crema y oro, y el contorno de los peleones. Es el mismo
  `TRAZO` del arte: la interfaz y el dibujo comparten pluma. (Las maquetas usaban `#22262a`; se queda la
  tinta del arte para no tocar al peleón).
- **Tinta corrida** (tinta-suave, `#55585a`): texto secundario sobre crema.
- **Crema** (crema, `#ede3cc`): las tiras, los campos y el texto principal sobre oscuro.
- **Gris de muro** (suave, `#c9d3d2`): texto secundario, rótulos y enlaces de la barra sobre oscuro.
- **Noche** (noche, `#232a31`): el color de base del fondo, debajo de las capas de cada hora.
- **Carbón** (carbon, `#2a2420`; **carbón claro**, `#3d342c`): el aparato del combate (marcador y
  reproductor) y el botón secundario.
- **Cadena** (`#a59a86` y `#5c554a`): los eslabones de los letreros colgados.

### Fondos de la hora

El fondo de la página no es un color: es una capa fija con grano (`feTurbulence`, 9 % de opacidad) y
manchas radiales sobre un degradado vertical. Se elige por la hora local al cargar y al volver a la pestaña:

| Franja      | Horas   | Degradado (arriba → abajo)      | Manchas                              | Cielo de la ventana (`--cielo1..3`) |
| ----------- | ------- | ------------------------------- | ------------------------------------ | ----------------------------------- |
| Amanecer    | 6-11    | `#4a4a48` → `#323a42` → `#232a31` | luz dorada baja arriba, gris azulado | `#8fa6b2`, `#e9c891`, `#f6e2b4`       |
| Azulejo     | 11-17   | `#24403b` → `#1a2b28`           | dibujo de azulejo crema al 6 %       | `#6f9bb8`, `#a9c8d6`, `#dfe7df`       |
| Atardecer   | 17-21   | `#3a3128` → `#2b3338` → `#1f262c` | madera, oro, verde agua, al 14-30 %  | `#4f5866`, `#d9a05a`, `#f2d08e`       |
| Noche       | 21-6    | `#1b2533` → `#121922` → `#1d2a33` | luces lejanas en hilera al pie       | `#121a2a`, `#24324a`, `#3c4a5e`       |
| Fijo (muro) | Opción  | `#3a3631` → `#25292a`           | manchas de pintura descascarada      | el del atardecer                    |

Los valores exactos de cada capa están en `mocks/j4.css` (`body.fondo-amanecer`, `.fondo-3`, `.fondo-1`,
`.fondo-4`, `.fondo-m`). Pasan a variables de `:root` al aplicar: también los colores de las manchas, con
`color-mix` sobre los tokens cuando se pueda.

### Named Rules

**The Un-Dorado Rule.** Cada pantalla tiene un solo botón dorado: su acción («Crear», «Buscar pelea»,
«Elegir mejora»). Si hay dos acciones, la otra es un botón secundario. El oro en relleno, fuera del botón,
es para letreros, medallas, la barra de experiencia y la marca: cosas que se cuelgan o se ganan.

**The Ganó-Perdió Rule.** El verde y el rojo de resultado solo aparecen en los sellos «Ganó» y «Perdió», con
la palabra. Los errores no son rojos: son una tira con su texto, junto a la acción que falló, con
`role="alert"`. El rojo óxido de la vida es una barra, no un color de texto.

**The One Pen Rule.** No hay colores a pelo: todo sale de una variable de `:root`, y la tinta de la
interfaz es el trazo del arte (`TRAZO`). Un test falla si `tokens.ts`, `styles.css` y este archivo dejan
de coincidir.

**The Lo-Claro-Se-Lee Rule.** El texto largo va en crema sobre oscuro o en tinta sobre crema. El oro como
color de texto solo a tamaño grande (24 px o más) sobre pizarra (4,3:1), o a cualquier tamaño sobre pizarra
honda, noche o carbón (más de 5,6:1).

## Typography

**Display Font:** Abril Fatface (con Georgia, serif)
**Body Font:** Courier Prime (con Courier New, monospace)
**Label Font:** Fjalla One (con Arial Narrow, sans-serif)
**Marca:** Alfa Slab One (provisional, ver Components)

**Character:** El letrero antiguo pintado a mano (Abril Fatface, con su contraste alto) frente a la máquina
de escribir de la cuenta del bar (Courier Prime). Fjalla One, estrecha y en mayúsculas, hace de rótulo
impreso. Las cuatro son OFL en Google Fonts: verificar la licencia, servirlas desde `@fontsource` (sin pedir
a Google) y anotarlas en `CREDITS.md` al aplicar.

Pesos que se cargan: Abril Fatface 400, Courier Prime 400 y 700, Fjalla One 400, Alfa Slab One 400. Solo el
subconjunto latino, con `font-display: swap`, y precarga de Courier Prime 400 y Abril Fatface.

### Hierarchy

- **Display** (Abril 400, fluido de 30 a 46 px, 1,05): el título de la portada y de los momentos (el final
  del combate sube hasta 72 px).
- **Headline** (Abril 400, 34 px): el título de página, en su letrero colgado.
- **Title** (Abril 400, 28 px) y **Title small** (22 px): letreros de sección y títulos de panel.
- **Cifra** (Abril 400, 34 px, `tabular-nums`): el valor de un medidor o una estadística.
- **Body** (Courier Prime 400, 17 px, 1,5): el texto corrido. A 60 caracteres por línea como mucho: la letra
  a máquina es ancha y cansa antes.
- **Body small** (Courier Prime 400, 15 px): ayudas, bajadas y texto secundario.
- **Dato** (Courier Prime 700, 18 px, en mayúsculas): el nombre y el dato principal de una tira. Los nombres
  propios de los peleones van como los escribió su dueño, sin forzar mayúsculas en el texto corrido.
- **Campo** (Courier Prime 700, 22 px, mayúsculas): lo que se escribe en un campo.
- **Rótulo** (Fjalla One 400, 15 px, mayúsculas, espaciado 0,14em): etiquetas de campo, la navegación, los
  nombres de medidor y las cuentas («Le quedan 3 peleas hoy»).
- **Rótulo chico** (Fjalla One 400, 13 px, 0,1em): cabeceras de tabla, el nivel junto a un nombre, sellos de
  racha. Es lo más pequeño que hay.

### Named Rules

**The Escala Rule.** No se escribe un tamaño ni un espaciado a mano: si falta un paso, se añade a la escala
de `:root` y aquí.

**The Columna Rule.** Las cifras que se comparan (estadísticas, ranking, marcador, fechas) van en
`tabular-nums`. Los títulos con `text-wrap: balance`, los párrafos con `pretty`.

**The Una-Voz Rule.** Abril Fatface no se usa para texto corrido ni por debajo de 22 px (salvo el botón);
Fjalla One siempre en mayúsculas y nunca en frases largas; Alfa Slab One solo en la marca.

## Layout

- **Contenedor de 73,75rem** (1180 px) como mucho, con 20 px de margen lateral (16 en el móvil). Una sola
  rejilla por pantalla: el aparato del combate y la ventana del peleón van dentro del contenedor, no de
  borde a borde junto a una columna.
- **El frente** de la portada y de la ficha son dos columnas por encima de 48rem: la ventana con el peleón
  a la izquierda y el panel de acción a la derecha, a la misma altura. Por debajo, una columna: la ventana
  primero, la acción justo debajo y a la vista sin hacer scroll en 360 × 740.
- **Punto de corte principal, 48rem.** Un ajuste más solo si resuelve un caso concreto, dicho en un
  comentario (como los de hoy para 320 px y el móvil apaisado).
- **Espaciado en múltiplos de 4** (4 a 64 px). Las maquetas usan 18, 22 y 26: al aplicar se redondean a la
  escala. Un letrero de sección lleva 64 px encima (le cuelgan las cadenas) y 16 debajo.
- **Nunca scroll lateral.** En el móvil, el aparato del combate va a sangre (sin margen lateral).
- **Zonas de toque de 44 px** en todo lo que se pulsa, también en «← Volver», «Opina» y los enlaces de la
  barra.
- **Barras fijas al pie** (la fila propia del ranking, confirmar): con `scroll-padding-bottom` igual a su
  alto, para que no tapen el foco.
- **La barra de arriba se pega siempre** (60 px en el móvil, en una sola fila; 76 en escritorio), salvo con
  el móvil apaisado. Lo que se pegue debajo usa `--alto-barra`.
- El hover solo existe con ratón (`hover: hover`).

## Elevation & Depth

La profundidad es de objetos del bar, con sombras duras y cortas, no de tarjetas flotando. Hay tres
alturas:

1. **El fondo**: el muro, quieto (capa fija).
2. **Lo que está colgado o apoyado**: paneles y ventana (marco con doble borde y una sombra de 10 a 24 px que
   los separa del muro), y letreros colgados (sombra corta hacia abajo).
3. **Lo que se pulsa**: botones y teclas con **canto**, una sombra dura del color hondo de su pieza justo
   debajo, como una tecla de rocola. Al pulsar, la pieza baja sobre su canto.

### Shadow Vocabulary

- **Marco de panel** (`0 0 0 3px madera, 0 0 0 4px filete, 0 0 0 6px tinta, 0 10px 24px #0008`): paneles,
  listas, colección y ventana del combate.
- **Marco de ventana** (`inset 0 0 0 2px filete, 0 0 0 4px madera-honda, 0 10px 30px #0009`, sobre relleno de
  madera con vetas finas): la ventana del peleón.
- **Tira** (`inset 0 1px 0 #fff8, 0 2px 4px #0006`): la tira apoyada en su panel.
- **Canto de botón dorado** (`0 6px 0 oro-hondo, 0 10px 18px #0009`); pulsado, `translateY(4px)` y
  `0 2px 0 oro-hondo`.
- **Canto de tecla** (`0 5px 0` del tono hondo de la tecla, `0 6px 10px #0007`).
- **Letrero colgado** (`0 6px 12px #0007`).
- **Velo de modal** (`rgb(20 14 10 / 62%)` con `backdrop-filter: blur(3px)`).

### Named Rules

**The Se-Hunde Rule.** Lo que se pulsa tiene canto y se hunde sobre él al pulsarlo. Lo que no se pulsa no lo
lleva, y lo apagado tampoco: el canto promete que algo se puede tocar. Con «reducir movimiento» no se
desplaza: solo cambia la sombra.

**The Colgado Rule.** Solo cuelga de cadenas lo que es un letrero: el título de la página, los de sección,
el nombre del golpe en el combate y el «¡Nivel N!» al subir de nivel (cuelga de la barra de experiencia del
final). Una tarjeta, un botón o un aviso nunca cuelgan.

## Shapes

- **Tiras** con esquinas de 3 px: papel cortado. Dos puntos de chincheta a la derecha (5 px, `#8a7d68`) en
  las tiras sueltas, no en las de una lista densa.
- **Paneles** con esquinas de 12 px y doble borde.
- **Botones** de 10 px y **teclas** de 8 px: piezas gruesas, redondeadas como plástico de rocola.
- **Letreros** de 4 px, con remaches donde son de lata (la marca).
- **Medidores** en píldora (999 px) con filete.
- **Medallas** y **medallones** redondos (puesto, cabeza del marcador), con aro de tinta de 3 px o filete de 2.
- **Sellos** de resultado y racha: rectángulo de 4 px con borde de 2 px en su color, girado −3 a −4°.

## Components

### Botón dorado

La acción de la pantalla (The Un-Dorado Rule).

- **Shape:** 10 px, alto mínimo 64 px; en la ficha ocupa todo el ancho de su columna.
- **Color:** degradado de oro claro a oro, letra de tinta en Abril Fatface 26 px (30 en «Buscar pelea»).
- **Canto:** el de oro hondo; con ratón, `filter: brightness(1.1)`; al pulsar se hunde.
- **Lo que acompaña** (cuántas peleas quedan, cuándo vuelven) va **debajo y aparte**, en rótulo, nunca dentro
  del botón.
- **Apagado:** pizarra honda con letra gris de muro, sin canto y sin degradado.
- **Foco:** anillo de 3 px de crema con 3 px de separación (sobre oscuro el oro no destaca contra el botón).

### Botón secundario

- **Style:** carbón claro con un filete dorado interior al 53 % (`inset 0 0 0 2px`), letra crema en Fjalla
  One 16 px mayúsculas, 8 px de esquina. Con ratón, un tono más claro.
- **Uso:** el reproductor del combate, «Ver más», «Ver la pelea otra vez», las acciones de un modal que no
  son la principal.

### Tecla

Elección entre pocas opciones (el sexo al crear, filtros).

- **Reposo:** pizarra honda con letra crema en rótulo y canto.
- **Pulsada** (`aria-pressed="true"`): fondo de oro al 20 % con aro interior de oro de 3 px, sin canto: se
  queda abajo.

### Tira

La unidad de contenido: una pelea del historial, una estadística, una fila de lista, una línea de narración.

- **Shape:** crema, 3 px, sombra de tira.
- **Bloque de clave:** a la izquierda, 52 px de ancho, en azul de clave con letra crema en rótulo: un
  número, una inicial o un icono. En listas estrechas, 30 px con el texto en vertical.
- **Texto:** el dato en Courier Prime 700 mayúsculas y la bajada en body small de tinta corrida.
- **Enlace:** la tira entera es el enlace; con ratón, contorno de oro de 3 px.
- **Lo que falta** (en la colección): transparente, con borde interior crema al 15 % y el dibujo en gris al
  50 %. Se ve que existe y que no lo tienes.

### Panel

- **Style:** pizarra con marco de panel, 12 px, 22 px de aire (18 en el móvil).
- **Panel hondo:** pizarra honda, para listas.
- Dentro de un panel, los títulos van en crema y los rótulos en gris de muro.

### Campo

- **Style:** crema, sin borde, con un bloque de 52 px de azul de clave a la izquierda (`border-left`) y
  sombra interior. Courier Prime 700 22 px en mayúsculas; el cursor en azul de clave.
- **Etiqueta:** rótulo encima, en gris de muro. Siempre visible: nunca solo el `placeholder`.
- **Error:** una tira debajo con el texto del error, enlazada con `aria-describedby`; el campo lleva
  `aria-invalid`. Sin rojo.

### Letrero colgado

El título de página (h1) y los de sección (h2) que abren una sección sobre el muro. No cuelgan los títulos
dentro de una tarjeta, un panel o un modal, ni los de las páginas de lectura larga (fechas de novedades,
apartados de legal), ni la cabecera compacta de la ficha y del combate.

- Lata de oro con letra de tinta en Abril Fatface (34 px el de página, 28 el de sección). Dentro solo cabe una
  cuenta corta en rótulo de tinta al 70 % («4 de 15»); una bajada que es una frase va fuera, debajo.
- Dos cadenas de 2 px y 28-30 px (eslabones de cadena y cadena honda) que salen a 20 px de cada borde.
- Al asomar en pantalla se mece una vez (1,4 s, ±2,5°): más corto que el «¡Nivel N!», porque un letrero
  ancho que gira más pisa lo de abajo.

### Ventana del peleón

El escenario de la portada y de la ficha.

- Marco de madera con vetas finas y filete (`.ventana`, 12 px de madera); es el mismo en las dos pantallas.
- **Portada** (`Ventana.tsx`): dentro, el cielo de la hora (`--cielo1..3`) con la bahía, los cerros con
  casas de colores, el ascensor, un barco y gaviotas; el zócalo de madera honda con filete y el piso de
  baldosas a cuadros en perspectiva. De noche los cerros se apagan (sin gaviotas, luna en vez de sol) y
  solo quedan las luces de las casas. Más alta que ancha en escritorio (22rem): ancha, el recorte se come
  el cielo. En el móvil, una franja baja, para que el campo del nombre siga a la vista: el recorte centra la cresta de los cerros, con algo de cielo, nunca solo el mar.
- **Ficha**: dentro va su escenario de combate (el lienzo de siempre), no la bahía.
- **Postigos** de madera pintada en verde agua (`--postigo`), que se abren en la apertura de la portada,
  una vez por sesión (`sessionStorage`). Con «reducir movimiento» no se pintan.
- El peleón en guardia, de pie sobre el piso, y su tarjeta (una tira) al pie de la ventana; el nivel, en la
  esquina, en Abril Fatface. (Pendiente para los PRs de pantalla: hoy la portada pone los carteles de
  siempre.)
- **Es muestra**: la escena definitiva de la ventana entra con el reboot de escenarios.

### Medidor

Experiencia en la ficha; vida en el marcador. La vida de la ficha es la máxima y no cambia: va en la pizarra
de «Cifras», no en un medidor (una barra siempre llena no mide nada).

- Nombre en rótulo a la izquierda y valor en cifra a la derecha (con el máximo en body small).
- Barra en píldora de 14 px (18 la de vida) sobre `#151b20`, con sombra interior y filete dorado al 40 %; el
  relleno, en degradado de su color (óxido la vida, oro la experiencia) con un brillo fino arriba. Sin rayas.

### Cifras

Las estadísticas de la ficha, en **estilo tiza**: título «Cifras» en rótulo aparte y, debajo, un panel de
pizarra (pizarra honda con un poco de polvo de tiza, marco fino de madera y filete, y sombra que lo despega
del muro) con cinco columnas sin cajas:

- **Vida**, la primera y más ancha, con la cifra a 1,5 veces el tamaño de las otras y en oro claro.
- **Aguante, Fuerza, Reflejos y Ritmo**, con la cifra en Abril Fatface crema.
- Cada cifra con su rótulo debajo (Fjalla One, mayúsculas, gris de muro), y un trazo de tiza: un halo corto y
  blando del color de la cifra, nunca un brillo de color.
- Las columnas, separadas por rayas discontinuas de crema al 28 %.
- En el móvil, la vida en su fila arriba y las cuatro debajo.

El estilo tiza sirve donde una pantalla enseña pocas cifras de un vistazo y las cifras son el contenido
(resumen del día, subida de nivel); no como adorno de una cifra suelta (roza el patrón de cifra-héroe).

### Pieza de colección

Armas, mañas y bichos en la ficha. **La colección completa no puede faltar**: lo que tiene y lo que le falta.

- Armas y bichos: rejilla de piezas (94 px mínimo), crema, con el dibujo arriba y el nombre en Courier Prime
  700 13 px. Lo que falta, como la tira que falta.
- Mañas: tiras estrechas con la clave en vertical.
- Cada pieza abre su ficha del glosario.

### Sello

«Ganó» y «Perdió» en el historial, y la racha.

- Rótulo en mayúsculas, borde de 2 px del color de su texto, girado −4°. Ganó en verde, Perdió en rojo
  (The Ganó-Perdió Rule).
- **Racha:** tinta con borde en su metal: bronce (3 seguidas), plata (5), oro (10). (Las maquetas la ponían en
  rojo; se mantiene la escalera de metales para no romper The Ganó-Perdió Rule.)

### Medalla y fila de ranking

- **Medalla:** disco de 40 px con aro de tinta de 3 px y el puesto en Abril Fatface: oro, plata, bronce.
- **Fila:** tira de 66 px de alto con tres columnas: puesto (bloque de clave; en los tres primeros, carbón
  con su medalla), nombre con mini figura y sello de racha, y nivel con récord a la derecha.
- **La fila propia** queda fija al pie con aro de oro de 3 px y el bloque del puesto en oro.
- **La tabla del día** de la portada usa la misma fila, con la propia aparte debajo y sin barra fija.
- **En el móvil:** sin cabecera ni mini figura; el récord pasa debajo del nombre.

### Aparato de combate

Marcador, escena y reproductor en un solo marco (marco de panel), sin cartel «X contra Y».

- **Marcador:** carbón; a cada lado, un medallón redondo de 54 px (38 en el móvil) con la cabeza del peleón
  y filete de 2 px, el nombre en dato crema con el nivel en rótulo chico, y la barra de vida.
- **Escena:** 430 px de alto (330 en el móvil).
- **Golpe con nombre:** un letrero colgado pequeño (Abril 30 px, girado −4°).
- **Daño:** número grande en Abril Fatface crema con sombra dura de óxido.
- **Narración:** una tira debajo del aparato, a máquina, con el golpe en negrita.
- **Reproductor:** carbón con filete arriba y botones secundarios.

### Modal

Un único componente `Modal` para todo: novedades, creación de peleón, fin del combate, confirmaciones.

- `<dialog>` nativo con `showModal()`; velo de modal; ancho máximo 860 px (520 para lectura y avisos).
- **Cabecera** con el título (y, si hace falta, un sello al lado, fuera del `h2`) y, arriba a la derecha, iconos
  de 44 px sin caja: el de cerrar y los que el modal necesite (compartir, ir a otra ficha), con su nombre
  accesible. En el móvil, con más de un icono, los iconos van en una fila encima del título. **Cuerpo** con scroll propio
  (`overscroll-behavior: contain`); **pie fijo** con la acción principal (un botón dorado como mucho) y la
  secundaria.
- El fondo no hace scroll (`body` bloqueado mientras está abierto). Ids con `useId`.
- **Foco inicial:** en el título (con `tabindex="-1"`) si es de lectura; en el primer campo si es un
  formulario. Al cerrar vuelve a lo que lo abrió.
- **Fin del combate** (segunda vuelta, 2026-12-14; maquetas en
  `docs/superpowers/specs/2026-12-14-fin-de-combate/mocks/`): se abre después del golpe final y cae desde arriba
  con un pequeño rebote. Sobre pizarra: «Ganaste» o «Perdiste» en display de oro con el sello de racha al lado y
  la crónica en una línea. **Lo ganado manda:** un medidor de experiencia grande que avanza de lo que había a lo
  de ahora y dice cuánto falta para el nivel siguiente. **Subir de nivel es el momento:** la barra se llena, la
  recorre un destello, saltan chispas de oro, el número de nivel rueda al siguiente, cae un letrero «¡Nivel N!»
  colgado de la barra y se columpia, y el dorado («Elegir mejora») late una vez (unos 3 s; quieto con «reducir
  movimiento»). Compartir y ver al rival son iconos de la cabecera. Al pie, el dorado con lo que lo acompaña
  debajo y «Ver la pelea otra vez»; en el móvil, el dorado arriba y a todo lo ancho. El visitante ve «¿Y tú?»
  en el cuerpo. Al cerrarlo, «Resultado» en la barra del reproductor lo reabre.

### Navegación

- **Barra:** sin fondo propio, sobre el muro. La marca a la izquierda; los enlaces en rótulo de 18 px y
  gris de muro, oro con ratón; la página actual subrayada en oro de 2 px. El primero es lo tuyo (tu peleón,
  «La calle» —la portada— si tienes varios, o «Haz el tuyo»); después, «Mis peleones», Ranking y la cuenta. Si no
  cabe, se recorta el nombre del peleón. «Más» cierra la lista y despliega lo de menos prioridad (2v2, Glosario,
  Novedades) en un panel como el del menú del móvil; cerrado, lleva él el punto de novedades. Al final, «Opina».
- **En el móvil:** marca, «Opina» y la hamburguesa (44 × 44, «Menú» para el lector). El menú es un panel
  que baja desde la barra; se cierra con Esc, al tocar fuera y al cambiar de página. Lo de «Más» va al
  fondo, sin botón: tras una raya de oro y en letra de cuerpo.
- **Volver:** «← X» sube un nivel y es fijo, no depende de por dónde se llegó. Con dos niveles por encima (la
  ficha de un peleón tuyo) va la ruta, sin flecha y de lo general a lo particular: «La calle › Mis peleones». La
  ficha de un rival no cuelga de «Mis peleones»: solo «← La calle».
- **Pie:** Glosario y Condiciones en rótulo gris de muro.
- **Saltar al contenido:** el primer elemento, visible solo con foco.

### Marca

**Provisional (se decide al verla en código, 0.4).** Placa de lata de oro con cuatro remaches de madera
honda en las esquinas, «Camorra» en Alfa Slab One 34 px (26 en el móvil) en tinta, y sombra corta. Sin
cadenas y quieta. La alternativa que se probó: colgada de dos cadenas, columpiándose al abrir la portada.

### Movimiento

- **El momento propio, en la portada:** la ventana abre sus postigos (1,1 s, con rebote), entra el peleón
  (1 s, sube y se enfoca) y sube su tarjeta; a la vez el panel de acción se desliza desde la derecha. En
  total, menos de 2,5 s, y la acción se puede usar desde el primer momento. Solo en la primera carga de la
  sesión (`sessionStorage`): volver a la portada no lo repite.
- **El resto, sobrio:** al entrar en la vista, cada bloque sube 14 px y aparece (0,7 s, escalonado 60 ms).
  Los letreros colgados se columpian una vez (1,4 s).
- **La ventana tiene vida:** el ascensor sube y baja (16 s), el barco cruza (60 s), las gaviotas planean,
  las luces de las casas parpadean y las olas van y vienen. Todo en `transform` y `opacity`.
- **Curvas:** `cubic-bezier(.16, 1, .3, 1)` para entrar; `cubic-bezier(.2, .9, .3, 1.4)` para columpiar;
  `cubic-bezier(.3, 1.3, .5, 1)` para los postigos; `cubic-bezier(.2, .9, .3, 1.25)` para el modal que cae.
- **Con «reducir movimiento»:** nada se mueve. Los postigos no se pintan (la ventana ya está abierta), el
  ascensor y el barco quedan en su sitio y los bloques aparecen sin desplazarse.
- El fondo de la hora es una capa fija aparte (un `::before` con `position: fixed`), no
  `background-attachment: fixed`: en el móvil esa propiedad o no funciona o repinta en cada scroll.

### Esperas

- **Nada de «Cargando…» suelto.** Mientras llegan los datos se ve la forma de la página
  (`Esqueleto.tsx`): letrero de lata apagado, tiras crema al 22 % y, en la portada y la ficha, la ventana con
  los postigos echados. Late despacio (1,6 s) y aparece a los 300 ms, para que una espera corta no parpadee;
  con «reducir movimiento», quieta. Para el lector de pantalla es un `role="status"` con «Cargando…».
- **La cabecera también espera** (`Pagina esperando`): el letrero apagado y sin texto, o las líneas de la
  cabecera compacta de la ficha y el combate, en su sitio. El esqueleto mide al menos una pantalla, para que
  el pie no suba y salga despedido. Una espera que sigue a otra sale ya, sin los 300 ms, y el foco pasa de la
  espera a la página (no cae a `body`).
- **Antes del JS**, en la portada, `index.html` ya trae la ventana cerrada en medio del muro (`.arranque`).
  La primera ventana que se monta después abre los postigos: la espera acaba abriéndose. Las demás rutas
  no tienen ventana que abrir y el servidor la quita (`arranqueDe` en `web.ts`): solo queda el muro.
- **Letras de reserva a medida** (`Fjalla respaldo`, `Abril respaldo`, `Alfa respaldo`, con `size-adjust`):
  mientras llegan las de verdad, el texto ocupa lo mismo y la barra superior no se parte en dos filas.
- Lo que hace que no haga falta esperar: `/me` viaja dentro del HTML, las letras del texto se precargan y
  el servidor anuncia el trozo de JS de cada página (ver `apps/server/src/web.ts`).

## Do's and Don'ts

### Do:

- **Do** sacar cada color, tamaño y espaciado de una variable de `:root` (The One Pen Rule, The Escala Rule).
- **Do** poner un solo botón dorado por pantalla, con lo que lo acompaña debajo y aparte (The Un-Dorado Rule).
- **Do** usar la tira crema con su bloque de clave para todo contenido que se lista o se enlaza.
- **Do** dar canto a lo que se pulsa y hundirlo al pulsar (The Se-Hunde Rule).
- **Do** acompañar «Ganó» y «Perdió» siempre con la palabra, nunca solo con el color.
- **Do** mostrar los errores junto a la acción que falló, en una tira con `role="alert"`, y distinguir sus
  causas (sin red, demasiadas peticiones, no existe, no es tuyo).
- **Do** respetar `prefers-reduced-motion`: el estado se ve igual, quieto.

### Don't:

- **Don't** usar fondos de tablas de madera: la madera es marco, nunca superficie.
- **Don't** usar rosados ni colores chillones; el atardecer se queda en oro y madera.
- **Don't** colgar de cadenas nada que no sea un letrero (The Colgado Rule).
- **Don't** usar verde o rojo fuera de los sellos de resultado y la barra de vida (The Ganó-Perdió Rule).
- **Don't** poner un cartel «X contra Y» sobre el combate: ya lo dice el marcador.
- **Don't** usar Abril Fatface en texto corrido ni Alfa Slab One fuera de la marca (The Una-Voz Rule).
- **Don't** pintar pobreza pintoresca ni objetos rotos: el bar está gastado, no en ruinas.
- **Don't** copiar nada de El Bruto: ni su paleta, ni su composición de pantalla, ni su diseño de personaje
  (plan.md §11).

## Listón de calidad por pantalla

Lo que `ux-reviewer` comprueba en cada PR de interfaz, a 360 × 740 y a 1440 × 900, además de las reglas de
arriba. Una pantalla no se da por buena si falla un punto.

### En todas

- Sin scroll lateral; nada cortado a 360 px; zonas de toque de 44 px.
- Contraste de 4,5:1 en texto normal y 3:1 en texto grande, iconos y anillos de foco.
- Todo se alcanza y se usa con teclado; el foco se ve siempre y ninguna barra fija lo tapa.
- Cada estado tiene su vista: cargando, vacío (con una salida), error (distinto por causa, junto a la acción,
  con `role="alert"`) y el normal.
- Un solo botón dorado. Un solo `h1`, en su letrero.
- Texto corrido a 60 caracteres por línea como mucho.
- Con «reducir movimiento», nada se mueve y no falta información.
- Los textos que usa `e2e/` siguen igual, o el test cambia en el mismo commit.

### Portada (Persuade)

- En 360 × 740 se ven, sin scroll, la ventana con un peleón, el campo del nombre y «Crear».
- La apertura no retrasa poder escribir.
- «Los del cerro» (podio de 3 y lista) y «Esta noche en la barra» (un ejemplo de pelea) debajo.
- «Mis peleones» (quien ya juega): en el móvil, una fila baja por peleón (retrato de 56 px, nombre y nivel
  arriba; debajo, su botón y, aparte bajo él, lo que le queda hoy, nunca lado a lado), sin el récord. Con más de diez, los diez primeros del
  orden elegido y «Ver los N»; buscando se ven todos los que coinciden.

### Creación de peleón (modal)

- El peleón se ve grande (300 px o más de alto en escritorio, la mitad del alto útil en el móvil) y cambia
  al escribir.
- «Personalizar aspecto» se abre y se cierra sin perder lo escrito; cada opción cambia el retrato
  (`ARTE.md` §3).
- El nacimiento del peleón tiene su momento antes del enlace de recuperación.

### Ficha

- Ventana con el peleón y su nivel; «Buscar pelea» dorado a todo lo ancho con las peleas que quedan debajo.
- Experiencia en medidor; «Cifras» aparte, en la pizarra, con la vida; la colección completa bajo un solo
  letrero, «Lo que tiene» (Armas, Mañas y Bichos van debajo, en rótulo con su cuenta); el historial entero (paginado).
- En escritorio, la columna del peleón se queda quieta toda la ficha, del alto de la ventana: ventana,
  cartela y la acción arriba («Buscar pelea» del dueño, o el desafío del visitante); debajo, Rachas y Peleas
  (letreros) en una zona con su propio desplazamiento, alcanzable con el teclado. A la derecha, lo que tiene,
  Recluta y Denunciar. Con la ventana baja (menos de 39,5rem sin acción, 48rem con «Buscar pelea» y 50rem con el desafío o «¿Y tú?»), nada queda
  quieto y la ventana se achica para que la acción entre en la primera pantalla. El borde de abajo de la zona
  se desvanece, para que se lea que sigue.
- El escenario se encaja igual en cualquier ventana: recorta arriba y abajo como mucho un 15 % del alto (el
  pelo alto y el bicho de delante quedan justo dentro); si el hueco es más apaisado, el peleón se achica y el
  decorado (pizarra, filete y suelo) sigue a los lados. Nunca se pierden la cabeza ni los pies.
- En el móvil, la ventana se pega bajo la barra (el peleón viaja contigo; lienzo de un 30 % del alto como
  mucho, un 25 % en teléfonos bajos, y suelta en apaisado) y lo elegido sale en una hoja abajo, sobre «Buscar
  pelea», que se cierra con la equis o tocando fuera de la colección (la ventana también la cierra): la cartela nunca va pegada con la ventana (juntas se
  comían más de media pantalla). «Buscar pelea» pegado al pie, a la vista sin scroll (el desafío, en ese
  mismo sitio, sin pegar); después Rachas, Peleas, Recluta y Denunciar.

### Combate

- El aparato entero (marcador, escena y reproductor) cabe en la pantalla del móvil sin scroll.
- El golpe final se ve entero antes de que se abra el modal del final.
- El registro en texto sigue disponible.

### Arena y 2v2

- Cada rival con su figura, nivel y récord, comparable con el tuyo; los bots, marcados.
- El motivo de una pareja deshabilitada se alcanza con teclado.

### Mejora de nivel

- Las dos opciones se ven en el peleón (el arma en la mano) y se comparan; lo que cambia (vida, un bicho que
  la baja) se dice.
- Tras confirmar, se cuenta lo ganado; un fallo al guardar se ve.

### Ranking

- Medallas en los tres primeros, la fila propia fija al pie, y el total que se enseña es el que se dice.

### Lectura (glosario, novedades, legal, opciones)

- Modo Read: letrero de página, texto en tiras o en panel a 60 caracteres, índice si pasa de tres pantallas
  en el móvil. Lo crítico (perder el peleón sin enlace) va arriba y destacado.
- Sin madera de cabecera ni colores de resultado para clasificar.
