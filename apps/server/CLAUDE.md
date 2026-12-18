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

**Cuentas opcionales:** los enlaces de acceso salen por Resend (`RESEND_API_KEY`, secreto leido de
`~/.config/camorra/resend-api-key`; `MAIL_FROM` en `deploy.yml`, y su dominio debe estar verificado en Resend).
Sin la clave, en produccion pedir un enlace responde 503; entrar con contrasena va igual. Detalle en `plan.md` §4.

**El rate limit vive en memoria del proceso** y se reinicia en cada deploy. Con una sola
maquina basta; con varias, haria falta un almacen compartido.
