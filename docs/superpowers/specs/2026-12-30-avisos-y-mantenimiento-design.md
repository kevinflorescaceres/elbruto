# Avisos a los jugadores, mantenimiento y 404

Aprobado por Kevin el 2026-12-30 (el 404 lo sumó al aprobar). Diseño y plan en uno.

**Para qué:** que nadie crea que el juego murió durante un corte, y poder decir algo a todos («A medianoche
cambia la competencia») sin desplegar.

## Enfoques

- **Mantenimiento:** la página la sirve kamal-proxy (`error_pages_path`). Descartado que la sirva la app (cae con
  ella) y un Worker de Cloudflare (otra pieza que mantener).
- **Avisos:** en la base, con órdenes de `pnpm admin`. Descartada una variable de entorno: obliga a desplegar.

## Diseño

1. `config/paginas-error/503.html`: un solo archivo, sin pedir nada (letra y dibujo dentro). Se recarga sola. Se
   genera con `pnpm --filter @camorra/web art` y un test avisa si difiere del arte.
2. La web distingue el 503 del proxy (HTML) de los 503 de la app (JSON con `error`). Mientras dura, una franja que
   no se puede cerrar y una consulta cada 10 s; al volver, se repite lo que había fallado.
3. Tabla `Aviso` (texto, desde, hasta). `avisar`, `avisos` y `quitar-aviso`, en hora de Chile. Sin `--hasta`, caduca al
   acabar el día de juego en que empieza. Quitarlo es ponerle fin: la fila queda como registro.
4. Sale uno, el que empezó más tarde. Va dentro del HTML (`datosIniciales`) y se consulta cada 2 minutos con la
   pestaña a la vista. Quien lo cierra no lo vuelve a ver. No sale en la pantalla de la pelea.
5. La franja va **debajo** de la barra: la barra ya está pintada antes de que baje el JS, y encima la empujaría.
6. 404: página propia con dibujo, en su trozo. Lo que tiene forma válida pero no existe (un peleón, un combate)
   sigue con `NadieAqui`, que dice qué falta.

## Lo que hay que probar

- Hora que no existe (cambio de hora), fecha imposible, `hasta` antes de `desde`, texto vacío o sin comillas.
- Aviso programado, caducado y dos a la vez.
- 503 con JSON no enciende el mantenimiento; un corte de red no lo cambia.
- Si falla la consulta del aviso, el HTML lleva igual el resto de los datos.
- kamal-proxy de verdad: con mensaje, sin él, y un despliegue durante el mantenimiento.

## Fuera

Varios avisos a la vez, avisos por jugador, enlaces dentro del aviso y panel web.
