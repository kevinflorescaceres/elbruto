---
version: 1
slug: "src-pages-ranking-tsx"
primary_target: "src/pages/Ranking.tsx"
related_targets: []
---

**Modo: Operate.** Un ranking se recorre buscando, no leyendo: densidad antes que adorno.

- **Quién:** jugadores que quieren ver dónde están y a quién tienen cerca; visitantes que curiosean («Los más temidos»). No salen bots.
- **Composición:** en el móvil, una lista densa de tres columnas (puesto, nombre, nivel con récord apilado) en un solo panel, con la fila entera como enlace a la ficha; por encima de 48rem, la tabla de cuatro columnas. Los tres primeros llevan el puesto en un cartel.
- **Tu puesto:** una barra fija al pie con «Tu peleón», en el mismo formato que las filas; sale de la ficha y desempata igual que la lista. Sin peleón, la barra no se pinta.
- **Estados:** vacío («Todavía no hay nadie. Sé el primero.»), error al cargar, nombres largos (hasta 20 caracteres) con puntos suspensivos.
- **Fuera por ahora:** retratos en el ranking (50 personajes SVG por pantalla).
