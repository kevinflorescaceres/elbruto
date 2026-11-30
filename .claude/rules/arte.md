---
paths:
  - 'apps/web/src/art/**'
  - 'apps/web/src/timeline*.ts'
  - 'apps/web/public/og.png'
  - 'apps/web/public/favicon.svg'
  - 'apps/web/public/*icon*.png'
---

## Arte (Fase 5)

`ARTE-Y-TOKENS.md` fija la variedad de peleones y los tokens de interfaz, y manda sobre
`plan.md` §11 en lo que detalla (el contenido original sigue sin negociarse). `PRODUCT.md` es el
contexto de producto para el trabajo de diseño.

- **El arte son datos.** `art/parts.ts` tiene las rutas SVG y las paletas; `art/poses.ts`
  las animaciones como keyframes. Ninguno de los dos sabe de Pixi ni del DOM.
- **Dos renderers, un origen.** `art/Fighter.tsx` pinta `<svg>` para la ficha y la arena;
  `art/pixiRig.ts` monta el mismo personaje como rig de contenedores para el combate.
  Si tocas una ruta, cambia en los dos sitios a la vez.
- **`pnpm --filter @camorra/web art <dir>`** escribe hojas de contacto en SVG
  (variedad, poses, golpes, armas, bichos). Es la unica forma de mirar el arte sin navegador:
  usalo antes de dar por buena cualquier ruta nueva. Para verlas como PNG hace falta un
  rasterizador (`@resvg/resvg-js` en un directorio aparte, no es dependencia del repo).
- **Las cuatro cabezas comparten la calota** (`CALOTA` en `parts.ts`): solo cambian de la sien
  para abajo. Pelos y sombreros se dibujan una vez contra ella. Un peinado tiene tres capas
  (`detras`, `encima`, `bajoSombrero`) y `montarCabeza(rasgos, sombrero?)` ya sabe ponerle un
  sombrero, aunque `Appearance` aun no tenga el campo. La hoja `cabezas.svg` lo comprueba.
- **Las animaciones se solapan** (la vuelta de un golpe suena encima del siguiente), y las hojas
  de contacto las pintan sueltas. Nada que dependa de "cuando acaba esta animacion" vale: la capa
  del brazo de atras sale de su pose en cada fotograma (`brazoAtrasDelante`). Lo que pase entre
  golpes se prueba en `timeline.test.ts`, que monta el combate y lo muestrea.
- **Iconos de app** (`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`): salen
  de `favicon.svg`, rasterizados a mano como `og.png`. Si cambia el favicon, se regeneran los cuatro: el
  de iOS y el maskable van a sangre (sin esquinas), y el maskable con el dibujo al 72% para que el
  recorte circular de Android no lo muerda.
- La apariencia sale de `Appearance`, que se genera en el motor y **se guarda en la BD**:
  cambiar el arte no debe cambiar la cara de un peleon ya creado.
