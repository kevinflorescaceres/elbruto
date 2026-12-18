---
paths:
  - 'config/deploy*.yml'
  - '.kamal/**'
  - 'Dockerfile'
  - 'apps/server/src/app.ts'
  - 'apps/server/src/routes.ts'
---

## Detras del proxy de Cloudflare

Con la nube naranja y SSL Full strict hay dos consecuencias:

- TLS: Let's Encrypt no renueva detras de Cloudflare (el reto TLS-ALPN lo contesta el borde),
  asi que kamal-proxy sirve un certificado de origen de Cloudflare. Ese certificado solo lo
  aceptan los bordes: **apagar la nube naranja deja la app sin HTTPS valido**. Para volver a
  la nube gris, antes cambiar `ssl` a `true` en `deploy.yml` (Let's Encrypt) y desplegar.
- IP del jugador: `TRUST_PROXY` es una lista de rangos (red Docker + bordes de Cloudflare), no
  un numero de saltos, y kamal-proxy lleva `forward_headers: true`. Con un numero, quien fuera
  directo a la IP del VPS se saltaria el rate limit falsificando `X-Forwarded-For`. Los rangos
  de Cloudflare estan copiados en `deploy.yml`: si cambian, el rate limit veria la IP del borde
  y todos compartirian cupo.
- Solo por Cloudflare: con `EXIGIR_PROXY=true` (en `deploy.yml`), el servidor responde 403 a lo que no
  le llega a kamal-proxy desde un borde de `TRUST_PROXY` (salvo `/api/health`). Se hace en la app y no
  en el firewall porque las otras apps del VPS van con la nube gris y Let's Encrypt, y Docker publica
  el 80 y el 443 saltandose ufw. **Para volver a la nube gris, quitar `EXIGIR_PROXY` antes**, o todo
  dara 403.
