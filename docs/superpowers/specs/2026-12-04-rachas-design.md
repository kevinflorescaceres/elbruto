# Rachas (y gigantes) — diseño

Aprobado por Kevin el 2026-12-04.

## Intención

Que se note quién está en racha, sin invadir. La racha ganadora debe verse mucho más que la perdedora.
Sirve a la vez para el estatus (presumir y ser un blanco apetecible), para dar motivos de volver, para
crear rivalidades entre peleones concretos y para informar al elegir rival.

## Objetivos

- Racha general por peleón: victorias o derrotas seguidas en 1v1, contando ataques y defensas.
- Mejor racha histórica.
- Racha contra un rival concreto («Domina a» / «Bestia negra»).
- Racha matagigantes: victorias seguidas contra rivales 2+ niveles arriba.
- Para que existan gigantes, abrir el emparejamiento de ±1 a −1..+3.

## No objetivos

- Contar el 2v2: no toca `wins`/`losses` y queda fuera.
- Crear una racha de días seguidos peleando o un «cortarrachas» como tipo de racha.
- Dar XP extra por ganar a un gigante. _(Se hizo aparte el 2026-12-21: `xpPorPelea` da la XP según el nivel del rival.)_

## Anti-objetivos

- Que sea invasivo: nada de modales nuevos, animaciones llamativas ni sellos por todas partes.
- Humillar en público: la racha perdedora no sale ni en el ranking ni en la arena.
- Romper las reglas de diseño: verde y rojo siguen reservados a «Ganó»/«Perdió», y el oro y la madera
  marcan lo que se gana.

## Reglas

- **Racha general** con signo: +N ganadas, −N perdidas seguidas. Ganar con racha ≤ 0 la deja en +1,
  y perder con racha ≥ 0 la deja en −1. Se ve desde 3 en los dos sentidos.
  - La ganadora lleva un sello en oro o madera con tres escalones: 3, 5 y 10.
  - La perdedora es solo texto gris discreto, sin sello.
- **Mejor racha**: el máximo positivo alcanzado. Se ve en la ficha.
- **Contra un rival**: una racha con signo por cada par ordenado (A contra B y B contra A). Cuentan
  ataques y defensas entre los dos. Se ve en la ficha (rachas vivas ≥ 3, sin bots) y en el fin de
  combate.
- **Gigante**: un rival con nivel ≥ el mío + 2.
- **Matagigantes**: solo cuentan las peleas contra gigantes. Ganar suma y perder contra uno pone la
  racha a 0; las demás peleas no la tocan. Se ve desde 3, y también se guarda la mejor.
  - Como solo se ataca hacia arriba como mucho a +3 y hacia abajo a −1, un defensor nunca está ante un
    gigante. En la práctica, la racha matagigantes solo cambia al atacar.
- **Emparejamiento**: se ataca de −1 a +3 niveles. La arena sigue con 6 tarjetas:
  - 5 de ±1, con personas primero y bots después, como hoy.
  - 1 hueco gigante de +2..+3, con personas primero y bots después.
  - Si no hay ningún gigante, se rellena con uno de ±1.
  - Los bots valen como gigantes.
- **Bots**: sus rachas se calculan, pero nunca se muestran.
- **Combate**: no cambia y `ENGINE_VERSION` no sube.

## Dónde se ve

| Sitio | Qué |
|---|---|
| Ficha | Sello de la racha actual (ganadora) o texto gris (perdedora), mejor racha, matagigantes y «Domina a / Bestia negra» |
| Ranking | Solo el sello de la ganadora, desde 3 |
| Arena | Solo el sello de la racha ganadora general del rival, desde 3 y nunca en bots. Marca «Gigante» en el hueco |
| Fin de combate | «Llevas N seguidas», «Se cortó tu racha de N», «Le cortaste una racha de N», la racha contra ese rival y la de matagigantes |
| Aviso de peleas recibidas | «Te cortó una racha de N» en la línea de esa pelea |

## Enfoques considerados

1. **Contadores y una tabla de pares** (elegido): columnas en `Brute`, la tabla `RachaRival` y la racha
   previa de cada lado en `Fight`. Todo se actualiza en la transacción de la pelea, y un comando
   recalcula desde el historial. Las lecturas son baratas, ranking incluido.
2. **Calcular al leer** con funciones de ventana sobre `Fight`: nunca se desincroniza, pero el ranking
   y la ficha harían consultas pesadas, y la mejor racha obliga a recorrer todo el historial.
3. **Solo contadores en `Brute`**, con las rachas contra rivales calculadas al leer: menos esquema, pero
   la ficha tendría que recorrer todas las peleas del peleón.

## Cómo se construye (decidido)

- Se entrega en dos PRs: primero los gigantes y después las rachas.
- Las reglas viven en el motor: `emparejamiento.ts` (`puedeAtacar`, `esGigante`) y `rachas.ts`
  (`siguienteRacha`, `actualizarRachas` y las constantes de visibilidad y escalones). El servidor solo
  las llama.
- La pelea bloquea las dos filas `Brute` ordenadas por id. Esto evita carreras en la racha del
  defensor y el interbloqueo cuando dos peleones se atacan a la vez.
- `pnpm admin recalcular-rachas` reproduce todos los `Fight` por `createdAt`, con los niveles sacados
  de los snapshots. Es idempotente y se corre una vez en producción.

## Decisiones mías (corregibles)

- Las rachas contra bots no salen en «Domina a / Bestia negra».
- La línea «Le cortaste una racha de N» del fin de combate.
- Los nombres en código evitan chocar con la `racha` de `sensacion.ts`.
- `/impeccable` decide los textos de los escalones y el estilo de los sellos.

## Queda para quien lo construya

- La forma exacta de los campos nuevos en los esquemas Zod.
- La consulta del hueco gigante.
- El texto final de cada línea, dentro del tono del juego y con tildes.
