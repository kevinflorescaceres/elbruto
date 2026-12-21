# Arena: carrusel opcional y tarjeta grande con más del rival

Fecha: 2026-12-21. Rama `feat/arena-tarjeta-rival` (desde main, cfec806).

## Por qué

El carrusel de rivales de #138 (móvil) debe ser opcional: quien prefiera la lista de antes la elige. Y la tarjeta
grande del carrusel muestra hoy lo mismo que la chica, así que no compensa: tiene que contar más del rival para
decidir si conviene pelear.

## Objetivos

- Opción nueva en Opciones, manejada como las otras (`opciones.ts`, `localStorage`, casilla en `Opciones.tsx`).
  Marcada: carrusel en el móvil. Desmarcada: la rejilla de siempre, también en el móvil. Por defecto, marcada.
- Tarjeta grande del carrusel con:
  - **Izquierda**, junto al peleón: sello de racha, marca de gigante y **puesto de hoy** (tabla del día de la portada).
  - **Derecha**: nivel, vida y récord; **sus cuatro cifras junto a las tuyas**, marcando dónde te supera y dónde
    no; armas, mañas y bichos **por su nombre**; **historial entre los dos** («le has ganado las últimas 3», «te ganó
    la última»).

## No objetivos

- Escritorio: sigue la rejilla, sin cambios (el modal de #139 es aparte).
- La tarjeta chica de la lista no cambia: la información extra es del carrusel.
- Bot/persona y maestro: descartados (aportan poco para decidir).

## Enfoques

- **A, elegido: ampliar `/opponents`.** Cada rival trae `puestoHoy: number | null` (nulo si es bot o no ha peleado
  hoy) y `rachaContigo: number | null` (desde `RachaRival` con desde = tu peleón; positiva si le vienes ganando,
  negativa si te gana, nula si nunca habéis peleado). Dos consultas más por tanda; tarjeta completa desde el
  principio.
- B, descartado: endpoint por rival al centrarlo. Saltos de altura, una petición por deslizamiento, choca con el
  rate limit.
- Descartado: puesto en el cliente con `/api/hoy` (solo trae los 5 primeros y los tuyos).

## Decisiones

- Servidor: sacar de `hoy.ts` la consulta que arma la tabla del día a una función reutilizable, y filtrarla a los
  ids de la tanda. Es solo consulta: no decide nada del juego.
- Esquema en `packages/shared`: un `rivalArenaSchema` = perfil + los dos campos, validado en los dos lados.
- `useCarrusel` recibe si está permitido; con la opción apagada, `activo` es falso aunque sea móvil.
- La web lee la preferencia guardada en el navegador al abrir la pantalla de la arena. Como se cambia en
  Opciones, que es otra pantalla, al volver a la arena ya vale; no se sigue el cambio en vivo desde otra pestaña.
- Cifras: las del rival al lado de las tuyas, con la diferencia marcada; nada de fórmulas de combate en la web.
- Textos con tildes; entrada en `novedades.ts` (fecha de despliegue) y en la del 21 si va junto a #138/#139.

## Para quien construya

- Maquetación exacta de las dos columnas a 320-480 px, y cómo se marcan las cifras (flecha, color, ambas): a tu
  criterio, con los tokens de `styles.css`; revisarlo luego con `ux-reviewer`.
- Nombres de armas, mañas y bichos: los del catálogo/glosario ya usados en la ficha.
- Tests: esquema y servidor (`api.test.ts`), `opciones` (default y lo guardado antes), e2e de `arena.spec.ts` con la
  opción apagada.
- #139 espera a que este cambio esté resuelto (Kevin, 2026-12-21): esta rama sale de main y luego se rebasa
  #139 encima, porque los dos tocan `Arena.tsx`.
