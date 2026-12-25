# La competencia de ayer, en la portada

## Para qué

La competencia cierra a medianoche y nadie se entera de cómo terminó: solo queda la cinta en la
ficha. Al volver, el jugador ve cómo le fue a cada peleón suyo que compitió y puede quitar el aviso.

## Qué se ve

Un bloque en la portada de quien ya juega, encima de «Mientras no estabas»:

```
La competencia de ayer                 Ya lo vi
[cara] El Tila    🎀 1.º        Niveles 1 a 8 · 5 ganadas, 1 perdida
[cara] La Chola      6.º        Nivel 9 o más · 3 ganadas, 2 perdidas
[cara] El Rucio      Sin puesto Niveles 1 a 8 · 0 ganadas, 4 perdidas
También hiciste podio el miércoles: El Tila, 2.º
```

- Salen los peleones propios que atacaron ayer. Primero los que tienen puesto, del mejor al peor.
- El podio se destaca con su cinta. «Sin puesto»: no ganó, o ya había dos suyos delante.
- Se ven tres; el resto, con «Ver más».
- La última línea recoge los podios sin ver de los 7 días anteriores a ayer. Sale aunque ayer no
  compitiera nadie; en ese caso el título es «Tus podios».
- Sin nada que contar, no hay bloque ni hueco.
- «Ya lo vi» lo quita en todos los dispositivos de la cuenta hasta el próximo cierre. Si no se
  pulsa, a medianoche lo reemplaza el del día siguiente.
- Las ganadas y perdidas son las que cuentan para la tabla, las mismas que se veían en ella.

## Alternativas

- **Bloque en la portada (elegida por Kevin, 2026-12-25).** Se ve al volver y no interrumpe.
- Popup: celebra más, pero se junta con el de los ataques recibidos.
- Solo podios: más simple, pero quien quedó 4.º no se entera.

## De dónde salen los datos

No se recalcula nada en las visitas (lo pidió Kevin, por rendimiento). El cierre del día
(`cerrarDia`, en `podios.ts`) ya calcula la tabla completa una sola vez y hoy guarda solo el podio
y tira el resto. Ahora guarda también una fila por peleón que compitió.

- Tabla nueva `Resultado`: `dia`, `bruteId`, `tramo`, `puesto` (nulo: sin puesto), `ganadas`,
  `perdidas`. Clave `[bruteId, dia]`, que es justo por donde se lee. Se borra con el peleón.
- Se escribe en la misma transacción del cierre, así que nunca queda a medias.
- `Podio` no cambia: de ahí siguen saliendo las cintas y los podios de días anteriores.
- `Keeper.competenciaVistaHasta`: último día descartado («YYYY-MM-DD»). Nulo: nunca lo ha pulsado.
- Costo por visita a la portada: dos lecturas por índice de los peleones propios. Ninguna pelea.
- Crece unas decenas de filas al día. No se borran: sirven para rachas o historial más adelante.

Alternativas descartadas: recalcular ayer en cada visita (lee todas las peleas del día) y
recalcular una vez y guardar en memoria (se repite en cada reinicio y no aporta nada).

## Servidor

- `GET /api/avisos/competencia`: `{ dia, resultados, podios }`. Asegura antes el cierre con
  `podioDeAyer()`, que lo hace una vez al día. Sin cookie, vacío; no crea guardián.
- `POST /api/avisos/competencia/descartada` con `{ dia }`. Solo avanza, y nunca más allá de ayer.
- Esquemas Zod en `packages/shared`, validados en los dos lados.

## Límites

- El primer día tras desplegar, ayer ya está cerrado sin resultados: solo se verán los podios.
  El bloque completo empieza con el siguiente cierre. No se rellenan días viejos.
- Un fallo al cargar el aviso no afecta a la portada: no hay bloque.
- Fuera de esta entrega: aviso push, popup, y los resultados del torneo.
- La competencia por puntos (en espera) cambiaría el texto de ganadas y perdidas; el resto sirve.

## Pruebas

- Cierre: guarda a todos los que compitieron, con y sin puesto; dos cierres a la vez no duplican.
- Ruta: solo los propios, orden, podios de días anteriores, descarte que solo avanza.
- Web: tres y «Ver más», «Ya lo vi» con el foco puesto en un sitio con sentido, y caso vacío.
- Revisión en teléfono y escritorio con `ux-reviewer`, y entrada en `novedades.ts`.
