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

# Design System: Camorra

<!-- impeccable:design-map -->
Name: Camorra
Colors: secondary: madera #6b4a2e; tertiary: gana #2f5f3a; neutral: tinta #241f1c; secondary: oro #d8a046; tertiary: pierde #9a4a35; neutral: tinta-suave #55585a
Fonts: Abril Fatface (display, headline, title, title-small, cifra, boton); Courier Prime (body, body-small, dato, campo); Fjalla One (rotulo, rotulo-chico, boton-secundario); Alfa Slab One (marca)
Spacing: e-1 4px, e-2 8px, e-3 12px, e-4 16px, e-5 20px, e-6 24px, e-8 32px, e-10 40px, e-12 48px, e-16 64px
Radius: tira 3px, letrero 4px, tecla 8px, boton 10px, panel 12px, pildora 999px
North Star: «El bar porteño»
Rules:
- The Un-Dorado Rule. Cada pantalla tiene un solo botón dorado: su acción («Crear», «Buscar pelea»,
- The Ganó-Perdió Rule. El verde y el rojo de resultado solo aparecen en los sellos «Ganó» y «Perdió», con
- The One Pen Rule. No hay colores a pelo: todo sale de una variable de `:root`, y la tinta de la
- The Lo-Claro-Se-Lee Rule. El texto largo va en crema sobre oscuro o en tinta sobre crema.
- The Escala Rule. No se escribe un tamaño ni un espaciado a mano: si falta un paso, se añade a la escala
- (+4 more)
Elevation:
- Marco de panel: 0 0 0 3px madera, 0 0 0 4px filete, 0 0 0 6px tinta, 0 10px 24px #0008
- Marco de ventana: inset 0 0 0 2px filete, 0 0 0 4px madera-honda, 0 10px 30px #0009
- Tira: inset 0 1px 0 #fff8, 0 2px 4px #0006
- Canto de botón dorado: 0 6px 0 oro-hondo, 0 10px 18px #0009
- Canto de tecla: 0 5px 0
- Letrero colgado: 0 6px 12px #0007
- Velo de modal: rgb(20 14 10 / 62%)
Don't:
- Don't usar fondos de tablas de madera: la madera es marco, nunca superficie.
- Don't usar rosados ni colores chillones; el atardecer se queda en oro y madera.
- Don't colgar de cadenas nada que no sea un letrero (The Colgado Rule; el «¡Nivel N!» del final es un letrero).
- Don't usar verde o rojo fuera de los sellos de resultado y la barra de vida (The Ganó-Perdió Rule).
- Don't poner un cartel «X contra Y» sobre el combate: ya lo dice el marcador.
- Don't usar Abril Fatface en texto corrido ni Alfa Slab One fuera de la marca (The Una-Voz Rule).
- Don't pintar pobreza pintoresca ni objetos rotos: el bar está gastado, no en ruinas.
- Don't copiar nada de El Bruto: ni su paleta, ni su composición de pantalla, ni su diseño de personaje
Full: .impeccable/design-full.md (read a section when you need its detail)
