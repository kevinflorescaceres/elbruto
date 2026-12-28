---
version: 1
slug: "src-pages-brute-tsx"
primary_target: "src/pages/Brute.tsx"
related_targets: ["src/EscenaFicha.tsx","src/art/parts.ts"]
---

**Modo: Operate.** Es el panel de juego del dueño y la vitrina que se comparte. El visitante la ve en lectura, con «¿Y tú?» o «Desafiar» en lugar de las acciones del dueño.

- **Dueño:** viene a jugar su visita diaria. «Elegir mejora» si hay subida pendiente y «Buscar pelea» con las que le quedan, siempre a mano (en el escenario en escritorio, fijo abajo en el móvil). Después, su progreso: vida, estadísticas (con «¿Qué hace cada cifra?»), experiencia, armas, mañas y bichos, rachas, las cinco últimas peleas con «Ganó»/«Perdió» (el resto, en un modal que sigue abierto al volver de verlas) y «Recluta gente», un botón que abre el enlace en un modal.
- **Visitante:** llega desde un enlace o el ranking. Ve la misma vitrina y, en lugar de las acciones del dueño, «¿Y tú?» o «Desafiar». Puede denunciar el nombre.
- **Estados:** el peleón no existe (Nadie en el escenario), todavía no ha peleado, sin armas (solo puños), sin mañas, sin bichos, denuncia recibida, cargando, movimiento reducido (sin bucle: pose quieta y el gesto sustituido por un resaltado), Pixi sin WebGL (retrato SVG quieto).
- **Restricciones:** «Retrato del peleón» y «Buscar pelea» son textos del e2e; los nombres de armas, mañas y bichos salen del motor. Nada de la composición de El Bruto (plan.md §11): ni tabla de armas colgadas, ni rejilla de iconos de habilidades, ni bichos en un bloque aparte.

## Direction contract

THESIS: El peleón está en escena todo el rato y responde a lo que miras de su ficha: tocar un arma se la pone en la mano y la usa; tocar una maña le hace su gesto. Rechaza la ficha-de-datos con retrato estático al lado de listas de chips.

OWN-WORLD: La timba de siempre: papel, tinta de 2 px, esquinas de 3 px, Alegreya. El escenario es un recuadro de papel hondo con suelo de tinta suave; el nombre va en cartel de madera y oro (es lo ganado). Armas como piezas de canto de tinta dibujadas con su silueta (`Arma`); mañas como naipes verticales con su nombre en Alegreya; lo que falta, hueco con borde discontinuo y silueta en sombra. Bichos echados a los pies del peleón, dentro de la escena.

STORY: El dueño ve de un golpe quién es su peleón, cuánto le queda por coleccionar y cómo pelear ya; el visitante ve un personaje vivo que le dan ganas de tener. Tocar piezas enseña qué hace cada una sin salir de la página; el glosario queda a un enlace.

FIRST VIEWPORT: Escritorio (≥48rem): dos columnas. Izquierda ~44 %, pegada (sticky): escenario con cartel del nombre arriba a la izquierda, nivel y récord debajo, el peleón en guardia respirando al centro sobre el suelo, bichos echados a sus pies, una cartela con lo seleccionado (nombre + qué hace) abajo a la derecha, y la acción principal («Buscar pelea»/«Elegir mejora»/«Desafiar») en el pie del escenario. Derecha, con scroll: cifras, experiencia, armero (rejilla 7×2, «5 de 14»), mañas (naipes, «3 de 10»), bichos, rachas, peleas. Móvil: escenario arriba a ancho completo (~42vh), no pegado; la acción del dueño fija abajo como hoy.

FORM: Escenario que acompaña; 6.º de mi lista ordenada (repartido como cabeza de la tirada). seed:8070afa2b23326a1. Firma: tocar pieza → el peleón la hace (golpe por tipo de arma; esquiva/bloqueo/contra/etc. para mañas). Gramática de movimiento: reposo en bucle (`idle`), un gesto a la vez, vuelta a guardia; con `prefers-reduced-motion`, quieto.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

ADAPTACIONES (al construir, 2026-12-08):
- El nombre va en la cabecera de madera de todas las páginas (compacta), no en un cartel dentro del escenario: misma pieza en toda la web.
- La cartela de lo elegido va bajo el escenario (con el enlace al glosario en línea); dentro del lienzo flota solo el nombre, con la letra y el trazo de los rótulos del combate.
- El armero es de 5×3 en escritorio (3 en el móvil): los Puños hacen 15 piezas y los nombres de dos líneas piden el ancho.
- Móvil: escenario y cartela pegados arriba mientras se recorre la colección (sin eso, lo que se toca abajo se hacía fuera de la vista), y se sueltan al acabar los bichos. «Desafiar»/«¿Y tú?» y la tarjeta de pelear van tras la colección; la de pelear, pegada al pie.
- Los bichos se echan pegados a los bordes según su tamaño: el primero delante, a la derecha; el segundo detrás, fuera del recorrido de la esquiva.
- Reposo (pedido por Kevin, 2026-12-08): de frente (`REST`), respirando, y cada 6-11 s una chuleria al azar sin repetir (las cuatro celebraciones del combate, con cara socarrona o de alegria). Los gestos de armas y mañas se ponen en guardia, se hacen y vuelven de frente.
- Revision de Kevin (2026-12-08): de las celebraciones solo queda sacar bola; las otras chulerias son propias de la ficha (`CHULERIAS_FICHA`: ven, polvo, soberbio) y ninguna despega los pies. Los pies pisan dentro de la franja del suelo (`PISA`), no en su canto. El bicho elegido se pone de pie y se vuelve a echar al soltarlo (Escape o tocar fuera). Los bichos respiran y se rascan cada ~30 s (el anca va aparte, `ANCA_ECHADA`).
