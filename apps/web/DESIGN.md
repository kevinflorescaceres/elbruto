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

<!-- impeccable:design-map -->
Name: Camorra
Colors: primary: acento #7a3a3a; secondary: madera #4a2f1c; tertiary: gana #3f5c3f; neutral: tinta #241f1c; primary: acento-hondo #5c2b2b; secondary: oro #e4c07a; tertiary: pierde #7a3a3a (+6 more in the sidecar)
Fonts: Alegreya (display, headline, title, title-small, cifra, label-titulo, button); Alegreya Sans (lead, body, body-small, label)
Spacing: e-1 4px, e-2 8px, e-3 12px, e-4 16px, e-5 20px, e-6 24px, e-8 32px, e-10 40px, e-12 48px, e-16 64px
Radius: radio 3px
North Star: "El tablero de la timba"
Rules:
- The Pendiente Rule. El naranja (`--pendiente`) es solo para lo que al jugador le falta por hacer y puede pasar por alto, con botón de tinta. Hoy, los puntos sin repartir. Nunca para premiar ni decorar.
- The Cartel Rule. La madera con letra de oro es el color de lo que se gana: la barra superior, el
- The Ganó-Perdió Rule. El verde y el rojo de resultado solo aparecen en «Ganó» y «Perdió», con la
- The One Pen Rule. No hay colores a pelo: todo sale de una variable de `:root`, y la tinta de la
- The Escala Rule. No se escribe un tamaño ni un espaciado a mano: si falta un paso, se añade a la
- The Columna Rule. Las cifras que se comparan (estadísticas, ranking, marcador, fechas) van en
- The Se-Hunde Rule. Lo que se pulsa tiene canto de tinta y se hunde sobre él al pulsarlo.
- The Sin-Neblina Rule. Nada de sombras blandas para dar "elevación" a tarjetas en reposo.
Elevation:
- Pieza en reposo: --sombra-pieza
- Pieza levantada: --sombra-pieza-alta
- Pieza pulsada: --sombra-pieza-pulsada
- Flota sobre la página: 0 -6px 14px -8px rgb(36 31 28 / 45%)
- Cartel colgado: 0 6px 14px -6px rgb(36 31 28 / 45%)
Don't:
- Don't usar madera y oro para decorar: son el color de lo que se gana (The Cartel Rule).
- Don't usar verde o rojo fuera de los resultados.
- Don't dar sombras blandas a tarjetas en reposo (The Sin-Neblina Rule).
- Don't añadir otro punto de corte: el de la app es 48rem.
- Don't hacer modo oscuro sin rehacer antes el arte.
- Don't copiar nada de El Bruto: ni su paleta, ni su composición de pantalla, ni su diseño de
Do:
- Do sacar cada color, tamaño y espaciado de una variable de `:root` (The One Pen Rule, The Escala
- Do poner borde de tinta de 2 px y esquinas de 3 px a todo control y tarjeta.
- Do dar canto de tinta (`--sombra-pieza`) a lo que se pulsa y hundirlo al pulsar (The Se-Hunde Rule).
- Do acompañar «Ganó» y «Perdió» siempre con la palabra, nunca solo con el color.
- (+1 more)
Full: .impeccable/design-full.md (read a section when you need its detail)
