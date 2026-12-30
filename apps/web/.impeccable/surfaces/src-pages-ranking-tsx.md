---
version: 1
slug: "src-pages-ranking-tsx"
primary_target: "src/pages/Ranking.tsx"
related_targets: []
---

**Modo: Operate.** El ranking de siempre se recorre buscando, no leyendo: densidad antes que adorno.

- **Quién:** jugadores que quieren ver dónde están y a quién tienen cerca; visitantes que curiosean («Los más temidos»). No salen bots.
- **Qué no es:** no hay reglas ni reloj. En la otra pestaña, el ranking de hoy. Lo que da premios es la competencia (`src-pages-competencia-tsx.md`) y no debe parecerse.
- **Composición:** el primero, con retrato en marco de madera y sus tres cifras; los demás, en un panel por nivel, porque el orden es nivel y después victorias. La fila entera enlaza a la ficha.
- **Caras:** cada una se dibuja al acercarse a la pantalla (`Cara alVerse`). Las 50 de golpe sumaban un segundo con la CPU a un cuarto (2026-12-23).
- **Tu puesto:** una barra fija al pie en el móvil con «Tu peleón»; sale de la ficha y desempata igual que la lista. Sin peleón, la barra no se pinta.
- **Cuántos hay:** al pie.
- **La otra tabla, «Nadie los baja»** (`?ver=invictos`): defensas ganadas seguidas, desde tres. Atacar no la toca. En el móvil se pasa de una a otra con el dedo; en escritorio, por las solapas (`Deslizable.tsx`).
- **Estados:** vacío («Todavía no hay nadie. Sé el primero.»), error al cargar, nombres largos (hasta 20 caracteres) con puntos suspensivos.
