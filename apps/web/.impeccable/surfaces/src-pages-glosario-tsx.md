---
version: 1
slug: "src-pages-glosario-tsx"
primary_target: "src/pages/Glosario.tsx"
related_targets: ["src/glosario.ts","src/art/Arma.tsx"]
---

**Modo: Read.** Qué hace cada arma, maña y bicho, con sus cifras para compararlos. Se llega tocando una chapita de la ficha (`/glosario#arma-<id>`, `#mana-<id>`, `#bicho-<id>`, con «Volver a {ficha}») o desde el pie de la portada. No va en la barra superior: en el móvil le añadía una fila.

- **Fuente única:** `apps/web/src/glosario.ts`, que lee el catálogo del motor. Nada de cifras escritas a mano; la leyenda sale de las mismas columnas.
- **Pregunta del lector:** «¿qué hace esto que tengo, y cómo queda frente a las otras?». La fila a la que se llega queda marcada entre sus vecinas, con el foco y bajo la cabecera pegada.
- **Ancla que ya no existe:** aviso de estado arriba («Esa arma ya no está…»), en papel hundido, sin rojo.

## Direction contract

THESIS: una hoja de consulta de la timba para comparar, no un catálogo de tarjetas ni una ficha por cosa. Rechaza la rejilla de tarjetas iguales y la ficha técnica con casillas sueltas.
OWN-WORLD: el mundo de Camorra tal cual (papel, tinta, lápiz, Alegreya). Tablas con borde de lápiz y renglones finos; la fila marcada, en papel hundido con borde de vino entero (el foco usa el mismo borde). Cada arma y bicho con su dibujo del juego. Sin madera ni oro.
STORY: el jugador llega a su arma, la ve entre sus vecinas con las mismas columnas, lee la leyenda si una cifra no le dice nada, y vuelve a su ficha.
FIRST VIEWPORT: cabecera «Glosario», una frase, saltos Armas · Mañas · Bichos pegados arriba, y la tabla de armas agrupada por categoría con su cabecera pegada. Al llegar por ancla, la fila bajo la cabecera.
FORM: tabla por sección (armas por categoría, bichos), mañas en renglones con «pasiva/activa»; en el móvil la tabla se desplaza en su caja con el nombre fijo. seed: none (pinned) — rediseño tras la crítica del 2026-12-01 (20/36): «comparar armas», «todo», «dibujar las armas».
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
