---
paths:
  - 'apps/web/src/art/**'
  - 'apps/web/src/timeline*.ts'
---

## Arte (Fase 5)

`ARTE-Y-TOKENS.md` fija la variedad de peleones (los tokens de interfaz están en `apps/web/DESIGN.md`), y manda sobre
`plan.md` §11 en lo que detalla (el contenido original sigue sin negociarse). `PRODUCT.md` es el
contexto de producto para el trabajo de diseño.

- **[Fijo], [Hoy] y [Probado].** Cada regla de dibujo de `ARTE-Y-TOKENS.md` (§1.4 a §1.6) lleva una de las tres.
  Solo [Fijo] obliga; [Hoy] es lo que se eligio y se cambia si hay algo mejor, y [Probado] cuenta lo que no
  funciono con el dibujo de entonces, no lo que esta prohibido. Una regla nueva entra con su etiqueta.
- **Los tests de arte miran el resultado, no como esta escrito el dibujo.** La pieza se busca por su nombre
  (`Shape.pieza`; `Pieza.nombre` en los escenarios; si falta, se anade a la union), nunca por su grosor, su tinte o
  una coordenada, y se comprueba la regla («la amarra no pasa por el ojo sano»). Si un retoque rompe un test sin
  romper ninguna regla [Fijo], se corrige el test para que mire la regla.
- **El arte son datos.** `art/parts.ts` tiene las rutas SVG y las paletas; `art/poses.ts`
  las animaciones como keyframes. Ninguno de los dos sabe de Pixi ni del DOM.
- **Dos renderers, un origen.** `art/Fighter.tsx` pinta `<svg>` para la ficha y la arena;
  `art/pixiRig.ts` monta el mismo personaje como rig de contenedores para el combate.
  Si tocas una ruta, cambia en los dos sitios a la vez. Hay un tercero en texto, `art/svg.ts` (`figuraDe`),
  que usan las hojas de contacto y la imagen de cada combate: como es lo que comparan las hojas, va al dia con los otros dos.
- **Vistas previas (`og:image`), `og.png` e iconos de app**: `.claude/rules/arte-imagenes.md`. Lo que no puede
  olvidarse aqui: `ogCombate.ts` importa `parts.ts`, `poses.ts` y `svg.ts`, asi que **ninguno de los tres puede
  tirar de React, Pixi ni el DOM**.
- **`pnpm --filter @camorra/web art <dir>`** escribe hojas de contacto en SVG
  (variedad, poses, golpes, armas, bichos). Es la unica forma de mirar el arte sin navegador:
  usalo antes de dar por buena cualquier ruta nueva. Para verlas como PNG hace falta un
  rasterizador: `@resvg/resvg-js` es dependencia de `apps/server`, se puede usar desde ahi.
- **[Hoy] Las cuatro cabezas comparten la calota** (`CALOTA` en `parts.ts`): solo cambian de la sien
  para abajo. Pelos y sombreros se dibujan una vez contra ella. Un peinado tiene tres capas
  (`detras`, `encima`, `bajoSombrero`) y `montarCabeza(rasgos, sombrero?)` ya sabe ponerle un
  sombrero, aunque `Appearance` aun no tenga el campo. La hoja `cabezas.svg` lo comprueba.
- **Las animaciones se solapan** (la vuelta de un golpe suena encima del siguiente), y las hojas
  de contacto las pintan sueltas. Nada que dependa de "cuando acaba esta animacion" vale: la capa
  de cada brazo sale del giro del torso en cada fotograma (`capaDe`, la misma en los tres renderers:
  de frente, los dos brazos delante del torso; enroscado, el de atras detras; girado al rival, como en
  la guardia, el de atras cruza el pecho por encima de la cabeza, o la barba larga le tapaba el brazo
  (`Z_CRUZADO`); el del arma nunca tapa la cara). Igual los hombros: adonde los lleva el giro lo pone el pintado (`colocarHombros`
  en el rig, `hombroCorrido` en las hojas), y la `x` de un brazo en una pose es solo lo que da de si
  el hombro. Lo que pase entre golpes se prueba en `timeline.test.ts`, que monta el combate y lo muestrea.
- **Legible en las poses que se sostienen, libre en los pasos.** La carga, el contacto (que se congela)
  y la guardia son lo que el ojo lee: ahi el arma no tapa la cara ni se pierde contra la ropa de su
  mismo tono. Entre una y otra, que el arma cruce por delante del cuerpo es lo que pasa de verdad y
  vende el movimiento: no se corrige. Ojo: `capaDe` pone el brazo del arma de frente siempre bajo la
  cabeza, tambien en los pasos; un arma que cruce la cara pasaria por detras de ella.
- **En combate, el peleon esta en guardia (`COMBATE` en `poses.ts`)**: torso a tres cuartos (`giro` 0.5),
  brazo libre en guardia baja, arma apuntando al rival y piernas abiertas. El rig sale asi a la arena
  (`posar`) y cada animacion vuelve ahi (`enGuardia`: los ceros de su primer y ultimo frame pasan a ser
  la guardia), salvo la victoria, que acaba de frente, y la muerte, que acaba de perfil. Las animaciones se siguen escribiendo
  contra el reposo (`REST`), que es tambien la pose de la ficha.
- **La muerte** (`death` en `poses.ts`; el porque de cada pieza, en los comentarios del codigo). Lo que va junto:
  - Si cambian los frames, cambia tambien `MUERTE` (cuando suelta el arma, cuando toca el suelo), y si cambia
    lo que ocupa tumbado, `TUMBADO` (`timeline.ts`: sombra, bichos y companeros que se apartan).
  - Tumba la cadera (la raiz), no solo el torso: torso, piernas y brazos son relativos a ella. `tumbado`
    decide las capas y la bota espejada (`capaDe`, `botaEspejada`), y la cabeza va a un cuarto
    (`cabezaAUnCuarto`): el perfil entero no cuadraba.
  - Con menos movimiento salta a la pose final a mitad de su hueco, peleon y bicho, con el arma ya en el suelo.
  - En 2v2 nadie queda encima de un caido, ni de pie ni tumbado: `apartarCaidos` y `fueraDeCaidos`. En el 1v1, sus
    bichos se apartan en fila (`apartarFila`), y con los bichos delante cae un paso al fondo (`caerALaVista`).
  - Para mirar la foto final, captura un poco antes del final: al llegar, el reproductor deja de pintar el lienzo.
- **La pierna tiene rodilla**: `shinBack`/`shinFront` (canilla y bota) cuelgan de `legBack`/`legFront` (el muslo)
  en `RODILLA` (`parts.ts`). La canilla va encima del muslo y su canto de arriba no lleva trazo (los costados
  van como lineas aparte), asi que de pie no se ve la junta: una pose que no toque la canilla se ve igual que
  antes de la rodilla. Si cambias `pierna()`, compara las hojas de contacto de antes y despues pixel a pixel;
  una muesca de medio trazo en el canto de dentro de la rodilla es el sintoma de que el redondo asoma.
- **El decorado es quieto y va en una cache** (`cacheAsTexture` en `timeline.ts`): se pinta una vez en una
  textura y cada fotograma es un rectangulo. Sin ella la plaza perdia un 20 % de ritmo. Si algun dia se anima
  algo del fondo (la llama de un candil, el agua del muelle), va en una capa aparte, fuera de la cache: dentro,
  o no se mueve o hay que rehacer la textura en cada fotograma, que es peor que no tenerla. Las piezas si
  cuestan al montar (se parsean y triangulan en el movil): `escenarios.test.ts` pone un tope por escenario, y
  pasarlo pide medir con `pnpm perf`.
- La apariencia sale de `Appearance`, que se genera en el motor y **se guarda en la BD**:
  cambiar el arte no debe cambiar la cara de un peleon ya creado.
- **Atuendos** (`Appearance.outfit`, `ATUENDOS` en `parts.ts`): cada uno es una funcion del cuerpo, con la
  silueta primero y en `ropa` y todo lo de dentro dentro de la luchadora enjuta. Reglas y lo que se descarto,
  en `ARTE-Y-TOKENS.md` §1.6. La hoja `atuendos.svg` los pone en los seis cuerpos, de frente y en guardia.
- `Appearance.gender` (`'male' | 'female'`) elige cuerpo y cabeza en `parts.ts`; ausente es hombre, asi los
  peleones de antes no cambian. La elige el jugador al crear y no se puede cambiar.
