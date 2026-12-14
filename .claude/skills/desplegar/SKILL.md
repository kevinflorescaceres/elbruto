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

`https://camorra-staging.florescaceres.cl`. Todo lo de abajo vale igual añadiendo `-d staging` a cada
orden de `kamal` y cambiando el dominio en las comprobaciones. Diferencias:

- `config/deploy.staging.yml` se funde encima de `deploy.yml`; los secretos salen de
  `.kamal/secrets.staging` (con destino, `.kamal/secrets` no se lee). Servicio `camorra-staging`:
  contenedores, imagen y Postgres (`camorra-staging-db`) propios; no toca nada de producción.
- Se despliega desde la **rama de integración** de turno (hoy `integracion/bar-porteno`), no desde
  `main`: trabaja en un worktree de esa rama al día con `origin`. Los PRs de la serie apuntan a ella;
  cuando la serie está lista, un PR de la integración a `main` y se despliega producción como siempre.
  Si `main` avanza, se mergea `main` en la integración (no rebase: la rama es compartida).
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
- `apps/web/src/novedades.ts` debe tener una entrada con la fecha de hoy si el despliegue trae algo que
  el jugador note. Si no la tiene, pregúntalo antes de desplegar.
- Si ese commit no ha pasado CI (no es `main` tras un merge con CI en verde): `pnpm typecheck && pnpm test`
  antes. Si fallan, no se despliega.
- Las migraciones corren solas al arrancar el contenedor (`prisma migrate deploy`): no hay paso aparte,
  pero una migración destructiva merece avisar.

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
