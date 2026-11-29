# CLAUDE.md — Camorra

El plan completo está en `plan.md`. Se trabaja **una fase a la vez** (sección 10) y no se
avanza sin cumplir el criterio de "Listo cuando". La sección 11 (contenido original) no es
negociable.

## Comandos

| Comando                  | Qué hace                                         |
| ------------------------ | ------------------------------------------------ |
| `pnpm dev`               | Levanta server (:3000) y web (:5173) en paralelo |
| `pnpm test`              | Vitest sobre `packages/*` y `apps/server`        |
| `pnpm typecheck`         | `tsc --noEmit` en cada paquete                   |
| `pnpm lint`              | ESLint en todo el repo                           |
| `pnpm format`            | Prettier --write                                 |
| `pnpm db:up` / `db:down` | PostgreSQL 16 en Docker                          |

`pnpm` se activa con `corepack enable pnpm` (Node 22 lo trae; no hay instalación global).

## Base de datos (local)

El `.env` de la raiz (ignorado por git) manda sobre los valores por defecto, y la shell
manda sobre el `.env`. Lo leen los scripts del servidor, vitest, playwright y Prisma.

**En esta maquina el rol de Postgres se llama `rufianes`** por herencia del nombre
provisional del proyecto, y no tengo permisos para crear roles. Para dejarlo parejo, desde
una terminal con sudo (el `!` de Claude Code no puede pedir la clave):
`sudo -u postgres psql -c "ALTER ROLE rufianes RENAME TO camorra" -c "ALTER ROLE camorra PASSWORD 'camorra'"`
(renombrar arrastra la propiedad de `camorra` y `camorra_test`), y dejar en el `.env` solo
`GAME_TIMEZONE=America/Santiago`: sin ella el codigo cae a `Europe/Madrid`. Mientras tanto,
funciona igual.

Hay dos caminos y ambos valen:

- **Docker** (`pnpm db:up`): `docker-compose.yml` levanta PostgreSQL 16 y crea
  `camorra` y `camorra_test`. Es lo que usa CI.
- **PostgreSQL nativo**: esta maquina de desarrollo lo tiene instalado y es lo que
  se ha usado. `sudo service postgresql start` y listo. **La instancia es compartida
  con otros proyectos** (`hattrick_db`): no tocar nada fuera de `camorra*`.

Los tests de integracion corren contra `camorra_test` y truncan las tablas entre
tests, asi que nunca pisan la base de desarrollo.

## Frontend

- `src/api.ts` es el unico sitio que habla con el servidor, y **valida cada respuesta**
  con los esquemas de `shared`. No hacer `fetch` suelto desde un componente.
- Los nombres de armas, mañas y bichos salen de `@camorra/engine` (`getWeapon`,
  `getSkill`, `getPet`). No duplicar tablas de nombres en la web.
- `src/fightLines.ts` es puro y no depende de React: convierte el log en lineas de
  texto. La Fase 4 reutiliza ese mismo recorrido para la linea de tiempo de PixiJS.
- Estilos: un `styles.css` y ya. Sin framework de CSS.
- **`/dev/combate/:semilla`** (solo con `pnpm dev`, fuera del build): un combate de nivel 10-30 simulado
  en el navegador y pintado con la pantalla de combate de verdad. La base local solo tiene peleones
  de nivel 1 a puños; es la forma de ver mañas, armas rotas, rótulos y resúmenes sin desplegar.

## Arte (Fase 5)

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
- La apariencia sale de `Appearance`, que se genera en el motor y **se guarda en la BD**:
  cambiar el arte no debe cambiar la cara de un peleon ya creado.

## Convenciones

- Paquetes del workspace: `@camorra/engine`, `@camorra/shared`, `@camorra/server`,
  `@camorra/web`.
- Los paquetes exportan **TypeScript fuente** (`exports: "./src/index.ts"`), sin paso de
  build intermedio. Vite y tsx los consumen directamente.
- Un solo `eslint.config.js` en la raíz, y un `vitest.config.ts` raíz. La única
  excepción es `apps/server/vitest.config.ts`: los tests de integración necesitan
  apuntar a otra base de datos y no pueden correr en paralelo sobre ella.
- Tests junto al código: `src/loquesea.test.ts`.
- `packages/engine`: cero dependencias, sin `Math.random`, sin `Date`, sin imports no
  relativos. **ESLint lo bloquea** (regla en `eslint.config.js`), no es solo una convención.
  Los tests del motor sí pueden importar `vitest`.
- Todo lo que cruza la red se valida con esquemas Zod de `packages/shared`, en los dos lados.
- **El servidor no contiene reglas de juego.** Todo lo que decide algo (`simulate`,
  `addXp`, `rollLevelUpOptions`, `applyLevelUpOption`, `createBrute`, `slugify`) vive
  en el motor. Si te ves escribiendo una fórmula en `apps/server`, está en el sitio malo.
- Prisma 7 no admite `url` en el schema: la conexión va en `apps/server/prisma.config.ts`
  y el cliente usa el driver adapter de `pg`. `prisma` está fijado en 7.10.0 porque su
  tag `latest` en npm apunta a una release candidate de la 8.
- `ENGINE_VERSION` sube cada vez que cambian las reglas del combate. Va por **6**.
  Los combates antiguos se siguen viendo: se reproducen desde su log guardado, no se
  vuelven a simular.
- **Los textos que ve el jugador llevan tildes.** Los comentarios del código no, para
  evitar problemas de codificación, pero la interfaz es español correcto.
- `apps/web/public/og.png` se genera con `pnpm --filter @camorra/web art` y se rasteriza
  a mano (ver la seccion de Arte). Se versiona: no se construye en cada despliegue.

## El combate

`combate.md` manda sobre la sección 6 de `plan.md` donde haya conflicto. Lo implementado:

- **Vida** `floor(30 + resistencia*6 + nivel*3)`. El término por nivel sube la vida en
  paralelo al daño, para que el combate no se acorte al subir. Era 1,5; pasó a 3 al quitar
  el redondeo de la fuerza, que subió el daño a nivel 10.
- **Intervalo** `round(intervalo*100 / (10 + velocidad))`, con un ±18% de azar. Sin ese
  azar, dos peleones iguales alternan en lockstep y nunca encadenan dos acciones.
- **Combos**: hasta 3 impactos, cada uno al 70% del **anterior** (no de la base), con
  probabilidad `comboRate + agilidad*3`, tope 45%.
- **Daño**: el aporte de la fuerza no se redondea; se trunca una sola vez, tras el ±20%.
  La armadura frena **cada** impacto (motor 5; antes solo el primero), con mínimo 1.
- **Nivel 1**: sin arma, con una maña al azar que nunca es Desjarrete (no hay nada que
  desarmar). Por eso los puños pegan 6 y no 3.
- **Defensa** en orden: esquiva → bloqueo → contraataque. El contraataque responde a la
  **esquiva**, y un arma larga en la mano añade 25 puntos. Revire es la excepción: también
  responde tras **encajar** un golpe (solo su porcentaje, sin el bonus del arma larga).
- **Arrojadizas** (motor 6): solo se lanzan, traen `stock` tiros por combate (las de uno revientan al
  lanzarse) y el daño escala con agilidad.
- **Rotura** (motor 6): `breakChance` se tira en cada impacto que conecta (el bloqueo cuenta, la
  esquiva no) y corta el combo. Rota o agotada, evento `weaponLost` y a puños; con armas encima,
  sacar otra pesa 60 en vez de 12.
- **Mascotas**: cuestan resistencia (2/3/6), así que tener bicho te hace más frágil.
- **Mañas de disparo** (motor 5): ninguna maña da "+N a una estadística", que ya lo da subir de
  nivel. Cuero Curtido, Resuello, Pies Ligeros y Brazo de Fragua se disparan en un momento del
  combate y lo dicen en el log con un evento `skill`, que el lienzo pinta con su nombre flotando.
  Trago Largo solo se bebe por debajo de la mitad de vida, y Desjarrete es un golpe que además
  hace perder el turno al rival (y lo desarma si lleva arma).

**Desviaciones del documento, medidas:** la esquiva es `17 + agilidad*3` y no `10 + agilidad*2`
(con base 10 los fallos se quedaban en 12,6% y el objetivo es 20-35%; el ×3 es para que un
punto de agilidad valga casi lo que uno de resistencia), y el techo del clamp es 36 y no 40
(con 40, a nivel 10 los fallos se iban a 35,6%).

**Cómo se mide si un arma, maña o bicho vale la pena:** `pnpm balance` clona el mismo peleón y
le da a uno el elemento y al otro los 3 puntos de estadística que siempre se ofrecen al subir de
nivel (`frenteAPuntos`, a niveles 3, 10 y 20). El 50% es una elección justa; la banda es [35, 65].
La tabla de "quien lo tiene contra quien no" sale sesgada: quien tiene más elementos tiene menos
estadísticas, y casi todo cae por debajo del 50%. Las armas bajan al ~42% a nivel 10-20 por diseño:
a esas alturas ya llevas varias y solo se empuña una.

**Cómo se mide el equilibrio entre categorías:** cara a cara, con ambos armados y armas de
distinta clase. Medir "tener arma contra no tenerla" da 86% para cualquier categoría,
porque mide que un arma vale más que una maña, no que una categoría domine a otra.

## Ajustes de reglas

`plan.md` §6 y §7 llevan marcadas con _(Ajustado en Fase 1)_ las reglas que cambiaron
al medir el balance. Si vuelves a tocar los números del catálogo, corre `pnpm balance`:
es la única forma de saber si un cambio rompe algo.

## Despliegue (Kamal en el VPS de Pantheon)

Produccion: `https://camorra.florescaceres.cl`, en un VPS compartido con otras apps
(Contabo, Ubuntu 24.04, usuario `deploy`). La ficha de despliegue vive en Pantheon.

- `config/deploy.yml`: la app, kamal-proxy (TLS con certificado de origen de Cloudflare, healthcheck en
  `/api/health`) y dos accessories: `db` (PostgreSQL 16, alcanzable solo dentro de la red
  `kamal` como `camorra-db:5432`) y `backup` (`pg_dump` diario a Cloudflare R2, 30 dias).
- `.kamal/secrets` no tiene valores: lee la clave de Postgres de
  `~/.config/camorra/postgres-password`, el certificado de origen de
  `~/.config/camorra/origin-{cert,key}.pem` y las credenciales de R2 de `~/.config/pantheon/`.
  Sin esos archivos en la maquina que despliega, no hay deploy.
- Registry local de Kamal (`localhost:5555`): la imagen se construye en tu maquina y
  viaja al VPS por un tunel SSH. Hace falta Docker local y estar en el grupo `docker`.
- Kamal construye desde el **commit** actual (git clone del HEAD), no desde el arbol de
  trabajo: lo que no este commiteado no se despliega.

```bash
kamal setup                       # la primera vez: proxy, accessories y app
kamal deploy                      # cada despliegue
kamal app logs -f                 # logs de la app
kamal accessory exec backup --reuse "sh backup.sh"   # backup a mano
```

Las migraciones corren al arrancar el contenedor (`prisma migrate deploy`), asi que no hay
paso aparte. Sin pooler de por medio, `DATABASE_URL` y `DIRECT_URL` apuntan a lo mismo.

**Detras del proxy de Cloudflare (nube naranja, SSL Full strict).** Dos consecuencias:

- TLS: Let's Encrypt no renueva detras de Cloudflare (el reto TLS-ALPN lo contesta el borde),
  asi que kamal-proxy sirve un certificado de origen de Cloudflare. Ese certificado solo lo
  aceptan los bordes: **apagar la nube naranja deja la app sin HTTPS valido**. Para volver a
  la nube gris, antes cambiar `ssl` a `true` en `deploy.yml` (Let's Encrypt) y desplegar.
- IP del jugador: `TRUST_PROXY` es una lista de rangos (red Docker + bordes de Cloudflare), no
  un numero de saltos, y kamal-proxy lleva `forward_headers: true`. Con un numero, quien fuera
  directo a la IP del VPS se saltaria el rate limit falsificando `X-Forwarded-For`. Los rangos
  de Cloudflare estan copiados en `deploy.yml`: si cambian, el rate limit veria la IP del borde
  y todos compartirian cupo.

**Reportes de la beta:** la franja de `ReportarProblema.tsx` (en cada `Pagina`) guarda en la
tabla `Feedback` y avisa al movil por ntfy si existe `NTFY_URL` (secreto, leido de
`~/.config/camorra/ntfy-url`; el tema de ntfy.sh lo lee cualquiera que lo sepa). Sin la
variable no avisa, pero el reporte queda guardado. Leerlos: `pnpm admin list-feedback`.

**El rate limit vive en memoria del proceso** y se reinicia en cada deploy. Con una sola
maquina basta; con varias, haria falta un almacen compartido.

## Antes de publicar

- El servidor sirve el frontend solo si existe `apps/web/dist`. En desarrollo no existe y
  de eso se encarga Vite con su proxy, asi que `pnpm dev` no cambia.
- **Pendiente** (plan.md §11): confirmar "Camorra" en el buscador oficial de INAPI. La
  busqueda previa y lo que falta estan en `docs/MARCAS.md`. No bloquea desplegar en privado.
- El contacto de `Legal.tsx` es `camorra@florescaceres.cl`, un reenvio de Cloudflare Email
  Routing (sin servidor de correo). No poner ahi un correo personal.

## Pruebas end-to-end

`pnpm e2e` levanta el servidor de produccion contra `camorra_test`, limpia la base y
juega el ciclo completo en Chromium. Es lo mismo que se despliega, no una version de
mentira. Necesita `pnpm exec playwright install chromium` la primera vez.

## Estado

Fases 0 a 6 completas. Desplegada el 2026-11-24 en `https://camorra.florescaceres.cl`.
El combate sigue `combate.md`, implementado entero incluida la sección 5 del ritmo.
Del ranking ya está hecho lo suyo. Quedan de las fases futuras: **torneos diarios** y **sonido**.

<!-- PANTHEON:INICIO -->

## Ficha de despliegue (Pantheon)

Este proyecto está registrado en Pantheon. Su ficha vive en `~/code/app-pantheon/fichas/<slug>.md`
(no en este repo): créala o actualízala con la skill `pantheon-app-sheet`. Si en una sesión cambia el
stack, los servicios externos, las variables de entorno o el método de despliegue, actualízala antes de terminar.
<!-- PANTHEON:FIN -->
