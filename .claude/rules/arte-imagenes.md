---
paths:
  - 'apps/web/src/art/ogCombate.ts'
  - 'apps/web/src/art/iconos*.ts'
  - 'apps/server/src/ogImagen*.ts'
  - 'apps/server/fuentes/**'
  - 'apps/web/public/og.png'
  - 'apps/web/public/favicon.svg'
  - 'apps/web/public/*icon*.png'
  - 'apps/web/public/favicon.ico'
  - 'apps/web/public/manifest.webmanifest'
---

## Imágenes fuera del juego: vistas previas, `og.png` e iconos

- **La imagen de vista previa de cada combate** (`og:image` de `/fight/:id` y `/2v2/:id`) sale de
  `art/ogCombate.ts`: los peleones del snapshot, en guardia y sin desvelar al ganador. La del enlace de reclutar
  (`/reclutar/:slug`, `ogRetoSvg`) pone al que invita frente a una silueta, y la de la ficha (`/b/:slug`,
  `ogFichaSvg`) al peleon solo con su nivel e historial; esas dos se guardan un dia: el peleon cambia.
- **WhatsApp a veces las recorta en un cuadrado central (x de 285 a 915) y diminuto**: lo que importa va dentro
  y grande (`SITIOS`).
- El servidor las rasteriza con resvg (`apps/server/src/ogImagen.ts`); la del combate, con cache de un año. La URL
  lleva `?v=` con el hash del paquete (`versionDelDibujo`): un despliegue que cambie el dibujo estrena URL y no
  hay que purgar Cloudflare. Las ya guardadas con la URL anterior no cambian.
- En produccion no hay codigo de la web: `pnpm --filter @camorra/web build` empaqueta el dibujo en `dist-og/`
  (esbuild, con motor y `shared` dentro), asi que `ogCombate.ts` y lo que importe **no pueden tirar de React,
  Pixi ni el DOM**.
- Las letras van en `apps/server/fuentes/` (TTF sacados de los WOFF latin de `@fontsource`, con su OFL): sin
  fuentes del sistema, un texto en otra letra no sale en vez de salir mal.
- **`og.png` va en las letras de la marca** (Alegreya y Alegreya Sans, las de `@fontsource` que sirve la
  web), que resvg no tiene. Se rasteriza en Chromium: el `og.svg` dentro de una página que carga esas
  fuentes (los CSS de `@fontsource` de `main.tsx`, o el `<link>` de Google Fonts con los mismos pesos:
  es solo la herramienta), esperar a `document.fonts.ready` y capturar a 1200×630. Con resvg el título sale en
  una sans de reserva sin avisar.
- **Iconos de app** (`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` y
  `favicon.ico`): salen de `favicon.svg`, con la geometría de `art/iconos.ts` (`ICONOS`). Si cambia el favicon,
  `pnpm --filter @camorra/web art <dir>` escribe un SVG por icono y se rasterizan a mano a su `px`;
  `favicon.ico` lleva PNG de 16, 32 y 48 dentro. `iconos.test.ts` falla si un PNG no mide lo que dice o si el
  manifest o `index.html` apuntan a uno que no existe.
