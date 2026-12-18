#!/usr/bin/env bash
# SessionStart (compact): las reglas con `paths:` y los CLAUDE.md de subcarpetas no se recargan al compactar.
# Lo que sale por stdout entra en el contexto: corto, y sin copiar aqui las reglas.
cat <<'TXT'
La conversacion se acaba de compactar y estas reglas ya no estan en el contexto. Antes de seguir tocando una de
estas zonas (tambien desde la shell), vuelve a leer su archivo; si no la vas a tocar, no lo leas:
- apps/web/src/art/ o timeline*.ts: .claude/rules/arte.md
- vistas previas (ogCombate, ogImagen), og.png o iconos: .claude/rules/arte-imagenes.md
- packages/engine/ o combate.md: .claude/rules/combate.md
- apps/web/: apps/web/CLAUDE.md
- apps/server/: apps/server/CLAUDE.md
- deploy.yml, .kamal/, Dockerfile, TRUST_PROXY o un despliegue: .claude/rules/cloudflare-proxy.md
Las imagenes vistas antes tampoco estan: no describas de memoria un detalle visual que el resumen no recoja.
TXT
