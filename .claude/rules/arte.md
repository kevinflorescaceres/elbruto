---
paths:
  - 'apps/web/src/art/**'
  - 'apps/web/src/timeline*.ts'
  - 'apps/web/public/og.png'
  - 'apps/web/public/favicon.svg'
  - 'apps/web/public/*icon*.png'
  - 'apps/web/public/favicon.ico'
  - 'apps/web/public/manifest.webmanifest'
---

## Arte: la técnica

Aquí solo va **cómo está hecho** el arte. Qué se dibuja y por qué (campos, variedad, apariencia guardada y
elegible, reglas de dibujo) está en `ARTE.md`; lo descartado, en `docs/arte-bitacora.md`; la interfaz, en
`apps/web/DESIGN.md`; el producto, en `PRODUCT.md`. `plan.md` §11 (contenido original) no se negocia.

### Contratos del rig y del reproductor

Romper uno de estos rompe el reproductor o las caras guardadas:

- Los nombres de `PartName` (`parts.ts`) son contrato: las animaciones de `poses.ts` los usan, y
  `art.test.ts` falla si una animación mueve una parte que no existe. Las articulaciones de `RIG` son
  pivotes reales: moverlas desplaza todo lo que cuelga.
- Toda pieza es una ruta SVG en `parts.ts` con un `fill` de la unión `Tinte`. No se cargan archivos.
- **Las rutas de arma no llevan arcos (`a`/`A`)**: `scalePath` escala solo pares x,y y lanza si ve uno
  (igual `desplaza`). Las de cara sí pueden.
- `lookFrom()` es puro y determinista: el mismo nombre da siempre el mismo peleón.
- La escena mide **1440 × 420** (`SIZE` en `escala.ts`), escalada por CSS y recortada por los lados en
  pantallas estrechas. Toda composición se define en esas coordenadas.
- Una acción dura exactamente `SEGUNDOS_POR_ACCION` (`fightScene.ts`), más otro tanto por cada ataque
  de más en el turno; `fightScene.test.ts` lo vigila.
- **Todo lo que se anima se crea antes de reproducir**: creado sobre la marcha, «Ir al final» y repetir
  dejan la escena a medias. Todo `fromTo` pasa por el envoltorio de `timeline.ts`, que fuerza
  `immediateRender: false`.

### Cómo está hecho

- **El arte son datos.** `art/parts.ts` tiene las rutas SVG y las paletas; `art/poses.ts`
  las animaciones como keyframes. Ninguno de los dos sabe de Pixi ni del DOM.
- **Dos renderers, un origen.** `art/Fighter.tsx` pinta `<svg>` para la ficha y la arena;
  `art/pixiRig.ts` monta el mismo personaje como rig de contenedores para el combate.
  Si tocas una ruta, cambia en los dos sitios a la vez. Hay un tercero en texto, `art/svg.ts` (`figuraDe`),
  que usan las hojas de contacto y la imagen de cada combate: como es lo que comparan las hojas, va al dia con los otros dos.
- **La imagen de vista previa de cada combate** (`og:image` de `/fight/:id` y `/2v2/:id`) sale de
  `art/ogCombate.ts`: los peleones del snapshot, en guardia y sin desvelar al ganador. La del enlace de reclutar
  (`/reclutar/:slug`, `ogRetoSvg`) pone al que invita frente a una silueta, y la de la ficha (`/b/:slug`, `ogFichaSvg`)
  al peleon solo con su nivel e historial; esas dos se guardan un dia: el peleon cambia. **WhatsApp a veces las
  recorta en un cuadrado central (x de 285 a 915) y diminuto**: lo que importa va dentro y grande (`SITIOS`). La URL
  lleva `?v=` con el hash del paquete (`versionDelDibujo`): un despliegue que cambie el dibujo invalida Cloudflare solo. El servidor la rasteriza
  con resvg (`apps/server/src/ogImagen.ts`) y la sirve con cache de un año. En produccion no hay codigo de la
  web: `pnpm --filter @camorra/web build` la empaqueta sola en `dist-og/` (esbuild, con motor y `shared` dentro),
  asi que `ogCombate.ts` y lo que importe **no pueden tirar de React, Pixi ni el DOM**. Las letras van en
  `apps/server/fuentes/` (TTF sacados de los WOFF latin de `@fontsource`, con su OFL): sin fuentes del sistema,
  un texto en otra letra no sale en vez de salir mal. Si cambia el arte, las imagenes ya guardadas en Cloudflare no cambian.
- **`pnpm --filter @camorra/web art <dir>`** escribe hojas de contacto en SVG
  (variedad, poses, golpes, armas, bichos). Es la unica forma de mirar el arte sin navegador:
  usalo antes de dar por buena cualquier ruta nueva. Para verlas como PNG hace falta un
  rasterizador: `@resvg/resvg-js` es dependencia de `apps/server`, se puede usar desde ahi.
- **Las cuatro cabezas comparten la calota** (`CALOTA` en `parts.ts`); capas del pelo, sombreros y orden de
  pintado en `ARTE.md` §6. La hoja `cabezas.svg` lo comprueba.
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
- **La muerte, con menos movimiento, salta a la pose final** a mitad de su hueco, sin caida ni rebote:
  igual el peleon (`playAnimation`) que el bicho (`caeDeEspaldas`). El arma que suelta aparece ya en el
  suelo en ese momento y las estrellitas salen quietas. Los momentos de la caida normal (cuando suelta
  el arma, cuando la espalda toca el suelo y tiembla el mundo) estan en `MUERTE` (`poses.ts`): si se
  cambian los frames de `death`, se cambian ahi. **Tumbado, gira la cadera** (la raiz), no solo el torso: con
  la cadera de pie las piernas quedaban en paralelo, una tapando a la otra, y el torso de frente se veia como
  desde arriba. Los valores de torso, piernas y brazos de los ultimos frames son relativos a esa cadera, y
  `estrellitas` suma su giro para encontrar la cabeza. `tumbado` (en la cadera, se anima como el giro) pone el
  brazo lejano detras del torso y espeja la bota de atras para que las dos miren al cielo: `capaDe` y
  `botaEspejada` en `parts.ts`, iguales en el rig de Pixi y en las hojas; `capaDe` pone ademas la pierna de abajo (la
  cercana) encima de la otra, como en el rig `espejarBota`, y la cabeza entre el torso y el brazo cercano, que
  pasa por delante de la cara (en el rig, `ordenarBrazos`). Bajo el torso escondia el menton. Al caer, la sombra se alarga bajo
  todo el cuerpo (`TUMBADO` en `timeline.ts`, que tambien usa `apartarBichos`), y las estrellitas giran frenando
  y se apagan a los pocos segundos (`ESTRELLITAS`), tambien tras la ultima muerte: quietas hasta el final se
  quedaban colgadas. Tumbado, la cabeza va a un cuarto (`Look.cuarto`, `cabezaAUnCuarto` en `parts.ts`): de los
  tres cuartos hacia el perfil, con la nariz asomando por el contorno; el perfil entero no cuadraba. En 2v2, el que
  cae donde ya esta tumbado su companero lo aparta hacia el lado con sitio (`apartarCaidos`, con su test), y nadie
  queda de pie encima de un caido: los vivos se apartan al caer el, al volver a casa y al celebrar, y el bicho que
  muere encima se aparta al caer (`fueraDeCaidos`; cuenta lo que se tapa en el dibujo, no la fila). Para mirar la
  foto final, captura un poco antes del final: al llegar al final el reproductor deja de pintar el lienzo.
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
- **Iconos de app** (`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` y
  `favicon.ico`): salen de `favicon.svg`. Su geometría está en `art/iconos.ts` (`ICONOS`): el de iOS y
  el maskable van a sangre, y el maskable con el dibujo al 82% para que el recorte circular de Android
  no lo muerda. Si cambia el favicon, `pnpm --filter @camorra/web art <dir>` escribe un SVG por icono
  y se rasterizan a mano a su `px`, como `og.png`; `favicon.ico` lleva PNG de 16, 32 y 48 dentro.
  `iconos.test.ts` falla si un PNG no mide lo que dice o si el manifest o `index.html` apuntan a uno
  que no existe.
- **`og.png` va en las letras de la marca** (hoy Alfa Slab One para la marca y Courier Prime para la frase, las de
  `@fontsource` que sirve la web; las imágenes de cada combate llevan además Abril Fatface), que resvg no tiene. Si `apps/web/DESIGN.md` cambia las letras, cambian también `og.png`, las de
  `apps/server/fuentes/` (imágenes de cada combate) y los textos del lienzo, en el mismo trabajo. Se rasteriza en Chromium: el `og.svg` dentro de una página que carga esas
  fuentes (los CSS de `@fontsource` de `main.tsx`, o el `<link>` de Google Fonts con los mismos pesos:
  es solo la herramienta), esperar a `document.fonts.ready` y capturar a 1200×630. Con resvg el título sale en una sans de reserva sin avisar.
- La apariencia **se guarda en la BD**: cambiar el arte no cambia la cara de un peleon ya creado. Que se
  guarda, que se deriva del slug y que se puede elegir: `ARTE.md` §2 y §3.
- **Atuendos** (`ATUENDOS` en `parts.ts`) y **luchadoras** (`gender`; ausente es hombre): reglas en `ARTE.md` §6.
  La hoja `atuendos.svg` pone cada atuendo en los seis cuerpos, de frente y en guardia.
