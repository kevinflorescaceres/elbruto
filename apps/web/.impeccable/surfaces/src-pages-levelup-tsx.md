---
version: 1
slug: "src-pages-levelup-tsx"
primary_target: "src/pages/LevelUp.tsx"
related_targets: []
---

**Modo: Operate**, pero es un momento: el único sitio donde el juego te deja decidir cómo crece tu peleón.

- **Tarea:** elegir una de dos mejoras (arma, maña, bicho o estadística); la otra se pierde («Dos caminos. Uno se queda por el camino»). Se elige con la tarjeta y se confirma aparte.
- **Prueba:** tu peleón aparece en las dos opciones, con el arma nueva ya en la mano si la opción es un arma, o como está. Así ninguna tira más de la vista que la otra. Al lado, sus cifras actuales.
- **Composición:** el cartel «Nivel N» cuelga sobre el escenario (es una de las excepciones al cartel de pantalla de madera) y debajo van las dos opciones en la `.rejilla`, que el e2e usa como selector.
- **Estados:** nada que elegir (se vuelve a la ficha), cargando, eligiendo (las tarjetas se desactivan). Texto del e2e: «Elegir mejora».
