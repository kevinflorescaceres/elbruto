---
name: desplegar
description: Úsala cuando Kevin pida desplegar Camorra a producción o a staging (kamal deploy), publicar el release de novedades, o cuando un despliegue tarde, falle o haya que comprobar que salió bien.
---

# Desplegar Camorra

Producción es `https://camorra.florescaceres.cl` (Kamal, VPS compartido, detrás de Cloudflare). Solo se
despliega cuando Kevin lo pide, cada vez; el `settings.json` global pide confirmar cualquier `kamal`. Si el
cambio toca `deploy.yml`, `.kamal/`, el `Dockerfile` o `TRUST_PROXY`, lee antes
`.claude/rules/cloudflare-proxy.md`.

## Cómo está montado

- `config/deploy.yml`: la app, kamal-proxy (TLS con certificado de origen de Cloudflare, healthcheck en
  `/api/health`) y dos accessories: `db` (PostgreSQL 16, alcanzable solo dentro de la red
  `kamal` como `camorra-db:5432`) y `backup` (`pg_dump` diario a Cloudflare R2, 30 dias).
- `.kamal/secrets` no tiene valores: lee la clave de Postgres de
  `~/.config/camorra/postgres-password`, el certificado de origen de
  `~/.config/camorra/origin-{cert,key}.pem` y las credenciales de R2 de `~/.config/pantheon/`.
  Sin esos archivos en la maquina que despliega, no hay deploy.
- Registry local de Kamal (`localhost:5555`): la imagen se construye en tu maquina y
  viaja al VPS por un tunel SSH. Hace falta Docker local y estar en el grupo `docker`.
- Sin pooler de por medio, `DATABASE_URL` y `DIRECT_URL` apuntan a lo mismo.

```bash
kamal setup                       # la primera vez: proxy, accessories y app
kamal deploy                      # cada despliegue
kamal app logs -f                 # logs de la app
kamal accessory exec backup --reuse "sh backup.sh"   # backup a mano
```

## Staging

Hoy no se usa: queda montado como recurso para cuando haga falta probar algo antes de producción, y solo
se despliega si Kevin lo pide.

`https://camorra-staging.florescaceres.cl`. Todo lo de abajo vale igual añadiendo `-d staging` a cada
orden de `kamal` y cambiando el dominio en las comprobaciones. Diferencias:

- `config/deploy.staging.yml` se funde encima de `deploy.yml`; los secretos salen de
  `.kamal/secrets.staging` (con destino, `.kamal/secrets` no se lee). Servicio `camorra-staging`:
  contenedores, imagen y Postgres (`camorra-staging-db`) propios; no toca nada de producción.
- Se despliega desde la rama que haya que probar, sin pasar por `main`. Lo de "Antes" vale igual,
  salvo el aviso de que HEAD no es `main`: aquí es lo esperado.
- Sin backups, sin ntfy y con `NO_INDEX` (`X-Robots-Tag: noindex`). La base se puede tirar y rehacer.
- No hace falta entrada de novedades para desplegar a staging, ni release de GitHub.
- Primera vez (o tras borrar la base): `kamal accessory boot db -d staging`, luego
  `kamal deploy -d staging`. No `kamal setup -d staging`: arrancaría también `backup` (inofensivo, sin
  credenciales, pero inútil). Los bots salen de `kamal app exec -d staging --reuse "pnpm seed"` si
  Kevin lo pide.
- Fuera del repo: `~/.config/camorra/staging-postgres-password` y el certificado de origen de
  Cloudflare `~/.config/camorra/staging-origin-{cert,key}.pem` (el de producción no cubre el
  subdominio). En Cloudflare, registro A `camorra-staging` → IP del VPS, con la nube naranja.

## Antes

Kamal construye desde **el commit HEAD**, no desde el árbol de trabajo.

```bash
git fetch && git status -sb          # rama y cambios sin commitear: esos NO se despliegan
git log --oneline -1                 # lo que se va a desplegar
kamal app version                    # lo que hay ahora: anotarlo para un rollback
```

- Lo normal es desplegar `main` al día tras un merge. Si HEAD es otra rama o va por detrás de
  `origin/main`, dilo y pregunta antes de seguir.
- Todo lo que se despliega a producción lleva entrada en `apps/web/src/novedades.ts` con la fecha de hoy
  (y esa fecha en `ULTIMA_NOVEDAD`, de `novedadesVista.ts`), también el arte y la animación. Si falta, escríbela (o avisa) antes de desplegar.
- Si ese commit no ha pasado CI (no es `main` tras un merge con CI en verde): `pnpm check`
  antes. Si fallan, no se despliega.
- Las migraciones corren solas al arrancar el contenedor (`prisma migrate deploy`): no hay paso aparte,
  pero una migración destructiva merece avisar.

## Mantenimiento

Un despliegue normal no corta el juego: esto es solo para cuando hay que pararlo (una migración que no
convive con la versión anterior, tocar Postgres). Sale de la máquina: solo si Kevin lo pide.

```bash
kamal app maintenance --message "Volvemos a las 00:30."   # todo responde 503 con config/paginas-error/503.html
kamal app live                                            # se reabre
```

- **Un `kamal deploy` en mantenimiento no reabre el juego**: sigue cerrado hasta `kamal app live` (comprobado con
  kamal-proxy v0.10.5).
- **`/api/health` contesta 200, vacío, aunque esté cerrado**: lo hace kamal-proxy. Para saber si está abierto, mira que
  traiga `engineVersion`, o pide `/`.
- La página viaja con cada despliegue: la que se ve es la de la versión que está puesta.
- Quien ya tenía el juego abierto ve una franja, que se va sola al volver (`FranjaAviso.tsx`).

Para avisar antes, sin desplegar (hora de Chile; sin `--hasta`, se va al acabar el día):

```bash
kamal app exec --reuse "pnpm admin avisar 'A medianoche paramos unos minutos.' --hasta '2026-12-31 00:30'"
kamal app exec --reuse "pnpm admin avisos"
kamal app exec --reuse "pnpm admin quitar-aviso <id>"
```

## Durante

`kamal deploy` en segundo plano (tarda ~5 min). Si falla con "permission denied" en
`/var/run/docker.sock`: `sg docker -c "kamal deploy"`. Nunca `sudo`: root no tiene la clave SSH ni los
secretos de `~/.config`.

**Lento no es colgado.** El log se queda en "Setting up local registry port forwarding..." mientras el VPS
hace el pull, con la salida en búfer. Antes de matar nada, mira en el VPS si hay un `docker pull` corriendo
y mide la subida (`head -c 10M /dev/urandom | ssh deploy@<ip> 'cat >/dev/null'`).

## Después: comprobar

```bash
curl -s https://camorra.florescaceres.cl/api/health           # ok y el engineVersion de simulate.ts
curl -s https://camorra.florescaceres.cl/ | grep -o '/assets/index-[^"]*\.js' | head -1
curl -sI -H 'Accept-Encoding: br' https://camorra.florescaceres.cl/assets/index-XXXX.js
#   -> content-encoding: br  y  cache-control con immutable
```

No digas "desplegado" sin esas salidas delante. Si algo no cuadra: `kamal app logs`. Si la versión nueva
quedó activa y falla: `kamal rollback <versión anotada antes>`. Si un deploy cortado dejó el bloqueo:
`kamal lock status`, y `kamal lock release` solo si seguro no hay otro deploy en curso.

## Después: publicar y anotar

- **Release de GitHub** (sale de la máquina: pide permiso). La fecha de la última entrada de novedades da
  la etiqueta. Si `gh release view vYYYY.MM.DD` ya existe, ese día ya se publicó: no se crea otro (dos
  despliegues el mismo día comparten entrada; si la entrada cambió, se edita el release, con permiso).
  `pnpm --filter @camorra/web --silent novedades | gh release create vYYYY.MM.DD --target main --notes-file -`
- **Ficha de Pantheon** (skill `pantheon-app-sheet`) solo si cambió el stack, un servicio externo, una
  variable de entorno o la forma de desplegar.
- Tareas de después (seed, `pnpm admin ...`) solo si Kevin las pide: no forman parte del despliegue.
