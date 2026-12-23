---
version: 1
slug: "src-pages-ranking-tsx"
primary_target: "src/pages/Ranking.tsx"
related_targets: []
---

**Modo: Operate.** Un ranking se recorre buscando, no leyendo: densidad antes que adorno.

- **Quién:** jugadores que quieren ver dónde están y a quién tienen cerca; visitantes que curiosean («Los más temidos»). No salen bots.
- **Vistas:** un filtro de tres (`?ver=`): las dos tablas de hoy por nivel, cada botón con cómo voy en ella, y «De siempre». Las de hoy (`TablaTramo.tsx`, también en la portada) llevan caras, «N ganadas», el «?» con las reglas y mi fila aparte si no quepo. Lo que sigue es la de siempre.
- **Composición:** en el móvil, una lista densa de tres columnas (puesto, nombre, nivel con récord apilado) en un solo panel, con la fila entera como enlace a la ficha; por encima de 48rem, la tabla de cuatro columnas. Los tres primeros llevan el puesto en un cartel.
- **Tu puesto:** una barra fija al pie con «Tu peleón», en el mismo formato que las filas; sale de la ficha y desempata igual que la lista. Sin peleón, la barra no se pinta.
- **Cuántos hay:** al pie de la de siempre; en la cabecera empujaba el filtro al cambiar de vista.
- **Estados:** vacío («Todavía no hay nadie. Sé el primero.»), error al cargar, nombres largos (hasta 20 caracteres) con puntos suspensivos.
- **Fuera por ahora:** retratos en el ranking (50 personajes SVG por pantalla).
