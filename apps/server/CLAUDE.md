# CLAUDE.md — apps/server

- Prisma 7 no admite `url` en el schema: la conexión va en `apps/server/prisma.config.ts`
  y el cliente usa el driver adapter de `pg`. `prisma` está fijado en 7.10.1 porque su
  tag `latest` en npm apunta a una release candidate de la 8.
- El servidor sirve el frontend solo si existe `apps/web/dist`. En desarrollo no existe y
  de eso se encarga Vite con su proxy, asi que `pnpm dev` no cambia.

**Opiniones de la beta:** el botón «Opina» de `Opinar.tsx` (en la barra de cada `Pagina`) guarda en la
tabla `Feedback` y avisa al movil por ntfy si existe `NTFY_URL` (secreto, leido de
`~/.config/camorra/ntfy-url`; el tema de ntfy.sh lo lee cualquiera que lo sepa). Sin la
variable no avisa, pero el reporte queda guardado. Leerlos: `pnpm admin list-feedback`.

**Tasas de victoria:** `pnpm admin tasas-victoria [--motor N] [--desde AAAA-MM-DD] [--min N]` cuenta cuánto ganan
los jugadores según el nivel del rival (de los snapshots de cada pelea), por grupos y por atacante. Solo lee
(transacción READ ONLY). En producción: `kamal app exec --reuse "pnpm admin tasas-victoria --desde ..."`.

**Aviso para todos:** `pnpm admin avisar "<texto>" [--desde "AAAA-MM-DD HH:MM"] [--hasta "..."]`, `avisos` y
`quitar-aviso <id>` ponen y quitan la franja bajo la barra sin desplegar (`avisoGeneral.ts`; `avisos.ts` es otra cosa: las
peleas recibidas). Sale uno a la vez, el que empezó más tarde.

**Mejoras elegidas:** cada elección deja una línea JSON en `LOG_MEJORAS`, con su `tipo` (`mejora` al subir de nivel,
`manas` que se quedan, `puntos` de armas repartidos o `aspecto` elegido, al crear o después) y cómo estaba el peleón. En producción: `kamal app exec --reuse "cat /logs/mejoras.jsonl"`. Está en un
volumen que sobrevive a los despliegues, pero no entra en el backup.

**Medidas de las peleas:** cada pelea vista deja en `LOG_MEDIDAS` cuánto tardó en estar lista y a cuántos fotogramas fue
(`medidas.ts`, `medida.ts` en la web), sin sesión, IP ni qué pelea: lo promete `Legal.tsx`, y un campo nuevo obliga a
revisarla. Leerlas: `kamal app exec --reuse "pnpm admin medidas"`.

**Cuentas opcionales:** los enlaces de acceso salen por Resend (`RESEND_API_KEY`, secreto leido de
`~/.config/camorra/resend-api-key`; `MAIL_FROM` en `deploy.yml`, y su dominio debe estar verificado en Resend).
Sin la clave, en produccion pedir un enlace responde 503; entrar con contrasena va igual. Detalle en `plan.md` §4.

**El rate limit vive en memoria del proceso** y se reinicia en cada deploy. Con una sola
maquina basta; con varias, haria falta un almacen compartido.
