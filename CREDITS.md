# Créditos y licencias

Todo el contenido de este proyecto —nombres de armas, mañas y bichos, textos de
interfaz y arte vectorial— está creado desde cero para él. No procede de ningún
otro juego.

## Dependencias de terceros

| Recurso                                                                                        | Licencia                                                  | Uso                                         |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------- |
| [GSAP](https://gsap.com)                                                                       | [Standard "no charge"](https://gsap.com/standard-license) | Línea de tiempo de la animación del combate |
| [PixiJS](https://pixijs.com)                                                                   | MIT                                                       | Render del combate en canvas/WebGL          |
| [React](https://react.dev) · [React Router](https://reactrouter.com)                           | MIT                                                       | Interfaz y rutas                            |
| [TanStack Query](https://tanstack.com/query)                                                   | MIT                                                       | Caché de peticiones                         |
| [Fastify](https://fastify.dev) y sus plugins                                                   | MIT                                                       | Servidor HTTP                               |
| [Prisma](https://prisma.io)                                                                    | Apache 2.0                                                | Acceso a la base de datos                   |
| [Zod](https://zod.dev)                                                                         | MIT                                                       | Validación de esquemas                      |
| [Vite](https://vite.dev) · [Vitest](https://vitest.dev) · [Playwright](https://playwright.dev) | MIT · MIT · Apache 2.0                                    | Construcción y pruebas                      |

**La licencia de GSAP merece atención.** La _standard license_ permite uso gratuito
en sitios y aplicaciones web, incluidas las comerciales, pero **no** en productos
donde se cobre por el acceso al propio software (suscripción o venta del juego).
Si algún día este proyecto se monetiza así, hay que revisarla y comprar la
licencia de negocio, o sustituir GSAP.

## Tipografías

| Fuente                                                           | Autoría                           | Licencia                  | Uso                                                     | Pesos cargados |
| ---------------------------------------------------------------- | --------------------------------- | ------------------------- | ------------------------------------------------------- | -------------- |
| [Abril Fatface](https://fonts.google.com/specimen/Abril+Fatface) | TypeTogether                      | SIL Open Font License 1.1 | Títulos, cifras, el botón dorado y carteles del combate | 400            |
| [Courier Prime](https://fonts.google.com/specimen/Courier+Prime) | The Courier Prime Project Authors | SIL Open Font License 1.1 | Texto corrido y datos (a máquina)                       | 400, 700       |
| [Fjalla One](https://fonts.google.com/specimen/Fjalla+One)       | Sorkin Type                       | SIL Open Font License 1.1 | Rótulos, navegación y botones secundarios               | 400            |
| [Alfa Slab One](https://fonts.google.com/specimen/Alfa+Slab+One) | José Manuel Solé                  | SIL Open Font License 1.1 | Solo la marca                                           | 400            |

Licencias verificadas en el `LICENSE` de cada paquete `@fontsource` (2026-12-13). La OFL
permite uso web, comercial incluido, sin coste ni atribución obligatoria en la propia
página; esta tabla la documenta igualmente. «Abril», «Abril Fatface» y «Alfa Slab» son
nombres reservados: si algún día se modifica una de esas fuentes, la versión modificada
lleva otro nombre. Se sirven desde Camorra (paquetes `@fontsource`, sin pedirlas a
Google) y **solo se cargan esos cinco pesos**: añadir más engorda la descarga de una
pantalla que ya carga 360 kB de PixiJS. Las imágenes de cada combate usan sus TTF, con
su licencia al lado, en `apps/server/fuentes/`.

**Si se añade otra fuente, se anota aquí con su licencia verificada antes de
publicarla.**

## Arte

Las rutas SVG de `apps/web/src/art/parts.ts` y las animaciones de `poses.ts` están
dibujadas y escritas para este proyecto. Estilo cartoon de trazo grueso y color
plano, con una paleta propia.
