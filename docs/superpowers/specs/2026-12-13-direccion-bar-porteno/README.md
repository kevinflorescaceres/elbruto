# Dirección visual aprobada: «Bar porteño» (Fase 0.2, 2026-12-13)

Kevin aprobó esta dirección el 2026-12-13. Es la entrada de la Fase 0.3 (reglas escritas: `PRODUCT.md`,
`apps/web/DESIGN.md` + `design-full.md`, `ARTE-Y-TOKENS.md`, `.claude/rules/arte.md`). Las maquetas son la
referencia visual. Para verlas, sirve esta carpeta (`python3 -m http.server` dentro de `mocks/`) y abre:
`j4-portada.html`, `j4-ficha.html`, `j5-combate.html` y `j5-ranking.html`.
Los mocks se hicieron a mano, en HTML y SVG; no son código del juego.

## Cómo se llegó

Hubo diez rondas, con tiradas `concept-seed` degradadas: sin catálogo ni imágenes. Se descartaron:
- Ronda 1: A Tablilla de micro, B Viñeta, C La picada.
- Ronda 2: D Feria flúor, E Lira popular.
- Ronda 3: F Mesa de taberna, G Baraja (fantasía medieval).
- Rondas 4 y 5: H Rocola gustó por su **estilo**, pero no por sus objetos. También se probaron I Tugurio, K Fiado, L Circo,
  M Peña y N Peña en el puerto.

Se eligió J «Bar porteño» y se refinó en las rondas 6 a 10.
Las listas de candidatos están en `../2026-12-13-peleon-nuevo/candidatos.md`.

## La dirección

- **Mundo:** un bar porteño de Valparaíso. Ventana a la bahía con los cerros, ascensor, barco y grúa; piso de baldosas
  a cuadros; letreros de lata; espejo pintado; repisa de botellas; pizarra. Cantina chilena actual, no medieval.
  Evitar la caricatura de pobreza y lo infantil.
- **Estilo heredado de la rocola:** fondo oscuro con textura. Tarjetas («tiras») crema con un bloque de color a la
  izquierda. Botones gruesos con sombra dura. Paneles con doble borde. Texto a máquina.
- **Letras:**
  - Títulos: **Abril Fatface** («letrero antiguo»).
  - Texto y datos: **Courier Prime** (a máquina).
  - Rótulos pequeños en mayúsculas: **Fjalla One**.
  - La marca «Camorra» va aparte: placa de lata ocre con remaches, en **Alfa Slab One**, sin cadenas. Kevin la
    prefirió así; está pendiente de confirmar.
  - Se descartaron como letra de títulos Limelight, Calistoga, Shrikhand, estarcido (Big Shoulders) y DM Serif.
- **Paleta:**
  - Madera y oro moderados: madera `#6b4a2e`, filete oro `#c9a14a`, acento oro `#d8a046`.
  - Pizarra azul en los paneles (`#33454e` / `#24323a`), crema en las tarjetas (`#ede3cc`), tinta `#22262a`.
  - Rojo óxido para la vida y para «perdió».
  - **Nada rosado ni chillón.** Kevin pidió bajar el rosa del atardecer.
- **Fondo de la página:** no es un color fijo. **Sigue la hora del teléfono:**
  - 6-11 h amanecer (gris azulado con luz dorada baja);
  - 11-17 h azulejo (muro verde con dibujo de azulejo suave);
  - 17-21 h atardecer (degradado cálido con manchas de pintura vieja y grano; el favorito de Kevin);
  - 21-6 h noche de puerto (azul de noche con luces lejanas).

  El cielo de la ventana del peleón cambia con la hora. **Opciones** permite dejar un fondo fijo; en la maqueta, el
  fijo es el «muro descascarado». **Sin fondos de tablas de madera.**
- **Movimiento:**
  - El momento propio es la apertura de la portada: el letrero se columpia, los postigos de la ventana se abren y
    entran el peleón y su tarjeta.
  - El resto aparece sobrio al llegar con el scroll. Los letreros de sección cuelgan de cadenas y se columpian.
  - La escena de la ventana tiene vida (ascensor, barco, gaviotas, luces de las casas).
  - Con «reducir movimiento», todo queda quieto.

## Pantallas (lo que fija cada maqueta)

- **Portada:**
  - Ventana con el peleón en guardia y su tarjeta.
  - Panel «Elige un nombre. Sale un peleón y pelea solo», con el nombre, el sexo, el botón dorado «Crear peleón»
    y «Personalizar aspecto».
  - «Los del cerro»: podio de 3 más una lista.
  - «Esta noche en la barra»: un ejemplo de pelea.
- **Ficha:**
  - Ventana con el peleón, su nivel y su tarjeta.
  - **Buscar pelea** como botón dorado grande que ocupa todo el ancho, con «Le quedan N peleas hoy» separado debajo.
  - **Vida** y **Experiencia** como medidores propios: píldoras con filete dorado, sin rayas.
  - «Cifras» como título aparte, sobre las 4 tarjetas.
  - **Colección completa** (armas, mañas y bichos, con lo que tiene y lo que le falta). No puede faltar.
  - Historial.
- **Combate:**
  - Marcador (medallón con la cabeza, nivel y barra de vida), escena y reproductor en un solo marco.
    **Sin cartel «X contra Y»**: ya lo dice el marcador.
  - Golpes con nombre como letrero de lata colgado; daño como número grande; narración en una tira a máquina.
  - **El final («Ganaste»/«Perdiste») va en modal**, después del golpe final, con «Ver la pelea otra vez» y un botón
    para reabrirlo.
- **Ranking («Los más temidos»):**
  - Filas-tarjeta con medallas oro/plata/cobre para los 3 primeros, mini figura, sello de racha, y nivel y récord.
  - El peleón propio queda fijo al pie con borde dorado.
- **Peleón:** el de hoy, sin tocar (el rediseño está aparcado: `../2026-12-13-peleon-nuevo/README.md`).

## Fuera de la Fase 0 (decidido)

- **«Los que más ganaron hoy»** en la portada: pedido para la próxima versión. Hoy el ranking es histórico
  (`ORDEN_RANKING`), así que hace falta contar las victorias del día en el servidor.
  Hecho el 2026-12-14 (#104-#106): tabla del día, racha de días y rival del día.
- **Reboot de escenarios:**
  - El puerto, la feria de barrio y el interior del bar serán escenarios de combate nuevos, en un reboot de todos
    los escenarios.
  - Los bocetos están en `mocks/j4.js` (puerto y bar), `mocks/feria.js` y `../2026-12-13-peleon-nuevo/escenarios/`.
  - En las maquetas, la ventana y la escena de combate son solo muestra.
- **Rediseño del peleón:** aparcado tras 4 vueltas.

## Para la 0.3

**Hecho el 2026-12-13:** el sistema está en `design-full.md` (esta carpeta), como borrador hasta que se aplique.

- Pasar esto a `DESIGN.md` y `design-full.md`:
  - tokens: colores de arriba y los cuatro fondos horarios;
  - tipografía y composición;
  - componentes: tira, panel, letrero colgado, medidor, botón dorado, modal de fin;
  - movimiento;
  - listón de calidad por pantalla.
- Tocar también `packages/shared/src/tokens.ts`, `styles.css` y `tokens.test.ts` cuando se aplique (la fase siguiente),
  no en la 0.3.
- `PRODUCT.md`: el tono de «bar porteño», y la cara que sale del nombre salvo que la elijas.
- El resto de la 0.3 sigue como dice el plan (`~/.claude/plans/el-supuesto-de-hoy-...md`).
