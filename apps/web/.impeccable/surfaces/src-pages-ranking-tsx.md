---
version: 1
slug: "src-pages-ranking-tsx"
primary_target: "src/pages/Ranking.tsx"
related_targets: []
---

**Modo: Operate.** El ranking de siempre se recorre buscando, no leyendo: densidad antes que adorno.

- **Quién:** jugadores que quieren ver dónde están y a quién tienen cerca; visitantes que curiosean («Los más temidos»). No salen bots.
- **Qué no es:** no hay reglas ni reloj. En la otra pestaña, el ranking de hoy. Lo que da premios es la competencia (`src-pages-competencia-tsx.md`) y no debe parecerse.
- **Composición:** el primero, con retrato y sus cifras; los demás, en un solo panel. Manda lo ganado y el nivel desempata. La fila entera enlaza a la ficha.
- **El marco del primero** (`MarcoJefe.tsx`) dice qué logro es por su silueta, no por el color: corona de laurel (más ganadas), ochavado con dos facones cruzados (los más temidos) y escudo de fierro con golpes (nadie los baja). Los tres llevan la chapa de oro con el 1. Una tabla nueva necesita su silueta.
- **Caras:** cada una se dibuja al acercarse a la pantalla (`Cara alVerse`). Las 50 de golpe sumaban un segundo con la CPU a un cuarto (2026-12-23).
- **«Los más altos»** (`?ver=altos`, `Escalera.tsx`): un peldaño por nivel con todos los que están en él, los cinco más altos con gente. Hay muchos empates, así que no hay un primero: el marco de madera y oro es del peldaño de arriba entero. Dentro, primero el más nuevo, con su fecha a la vista. Si el tuyo no llega, la barra dice cuántos niveles le faltan.
- **Las solapas:** una sola fila, también a 320 px, porque el dedo pasa de tabla en línea. En el móvil cada una lleva su emblema (el motivo de su marco, `iconosRanking.tsx`) y una palabra, y el nombre entero encabeza la tabla. En dos filas, la de arriba quedaba suelta de la barra.
- **Tu puesto:** una barra fija al pie en el móvil con «Tu peleón»; sale de la ficha y desempata igual que la lista. Sin peleón, la barra no se pinta.
- **Cuántos hay:** al pie.
- **Las otras tablas:** «Los más temidos» (`?ver=temidos`), por porcentaje de victorias, y «Nadie los baja» (`?ver=invictos`), por defensas ganadas seguidas, desde tres; atacar no la toca. En las dos hay que seguir activo. Se pasa de una a otra con el dedo o por las solapas (`Deslizable.tsx`).
- **Estados:** vacío («Todavía no hay nadie. Sé el primero.»), error al cargar, nombres largos (hasta 20 caracteres) con puntos suspensivos.
- **El gesto entre tablas** (2026-12-30) lo lleva `Deslizable.tsx` y no el `scroll-snap`: basta un empujón corto, la solapa cambia al soltar y se puede encadenar uno tras otro.
