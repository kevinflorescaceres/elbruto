---
paths:
  - "packages/engine/**"
  - "combate.md"
---

## El combate

`combate.md` manda sobre la sección 6 de `plan.md` donde haya conflicto. Lo implementado:

- **Vida** `floor(40 + resistencia*5 + nivel*3)` (motor 8; era `30 + 6·resistencia`). El término por nivel sube la vida en
  paralelo al daño, para que el combate no se acorte al subir. Era 1,5; pasó a 3 al quitar
  el redondeo de la fuerza, que subió el daño a nivel 10.
- **Intervalo** `round(intervalo*100 / (10 + velocidad))`, con un ±18% de azar. Sin ese
  azar, dos peleones iguales alternan en lockstep y nunca encadenan dos acciones.
- **Combos**: hasta 3 impactos, cada uno al 70% del **anterior** (no de la base), con
  probabilidad `comboRate + velocidad*3`, tope 45% (motor 8; era la agilidad). Es la velocidad del
  momento, así que Resuello también sube el combo. Los bichos tienen velocidad desde el motor 8: acelera
  su mordisco común (130) y da su combo.
- **Daño**: el aporte de la fuerza no se redondea; se trunca una sola vez, tras el ±20%.
  La armadura frena **cada** impacto (motor 5; antes solo el primero) en **porcentaje** (motor 8:
  `round(golpe·(100−armadura)/100)`; restar 2 fijos pesaba un tercio a nivel 1 y nada a nivel 30), con mínimo 1.
- **Nivel 1**: sin arma, con una maña al azar que nunca es la Zancadilla (`desjarrete`) (no hay nada que
  desarmar). Por eso los puños pegan 6 y no 3.
- **Defensa** en orden: esquiva → bloqueo → contraataque. El bloqueo es Mano Zurda más, entre peleones,
  `clamp(fuerza propia − la del atacante, 0, 10)` (motor 8, flojo a propósito: más fuerte, la fuerza dominaba
  y las armas se rompían más). El contraataque responde a la
  **esquiva**: entre peleones suma `clamp(5 + 2·(agilidad propia − la del atacante), 0, 20)` (motor 8,
  relativo como la esquiva para que no crezca con el nivel), y un arma larga en la mano añade 25 puntos.
  Revire es la excepción: también responde tras **encajar** un golpe (solo su porcentaje, sin reflejos
  ni arma larga). Con una arrojadiza en la mano, contestar es lanzarla (`contestar`, motor 8).
- **Arrojadizas** (motor 6): solo se lanzan, traen `stock` tiros por combate (las de uno revientan al
  lanzarse) y el daño escala con agilidad.
- **Lanzar** (motor 7): un lanzamiento es un solo impacto, sin combo y sin acercarse (`lanzado` en
  `resolveAttack`). No se ata a la categoría: `comboRate` es el extra del arma sobre la velocidad, y
  un 0 no quiere decir "no encadena" (las pesadas también tienen 0 y encadenan). La Hachuela es la
  única de mano con `throwWeight` mayor que 0 (peso de lanzar en `act()`; 0 = nunca, y con el tiempo todas tendrán el suyo): lanzada pega ×1,25 (`LANZAR_ARMA_DE_MANO`) y se queda en el suelo
  el resto del combate, sin romperse. Para compensar el combo perdido, las arrojadizas escalan más
  con la agilidad (`strengthScale` 110, cuchillos 100), no con más daño base: el combo venía de la
  agilidad y crecía con el nivel (desde el motor 8 viene de la velocidad: falta ver si el escalado sigue
  haciendo falta).
- **Elección de arma** (`weaponScore`, motor 7): daño esperado por tiempo con la misma cuenta que el
  golpe (`aporteDe`, `comboDe`): maña en las arrojadizas, combo esperado (ninguno al lanzar) y la
  armadura en cada impacto salvo pesadas. Antes contaba solo la fuerza, y con el escalado de 110
  daba la arrojadiza al peleón fuerte, que luego pegaba con su poca agilidad.
- **Rotura** (motor 6): `breakChance` se tira en cada impacto que conecta (el bloqueo cuenta, la
  esquiva no) y corta el combo. Rota o agotada, evento `weaponLost` y a puños; con armas encima,
  sacar otra pesa 60 en vez de 12.
- **Mascotas**: cuestan resistencia (2/3/6), así que tener bicho te hace más frágil.
- **Mañas de disparo** (motor 5): ninguna maña da "+N a una estadística", que ya lo da subir de
  nivel. Cuero Curtido, Resuello, Pies Ligeros y Brazo de Fragua se disparan en un momento del
  combate y lo dicen en el log con un evento `skill`, que el lienzo pinta con su nombre flotando.
  Trago Largo solo se bebe por debajo de la mitad de vida, y la Zancadilla es un golpe que además
  hace perder el turno al rival (y lo desarma si lleva arma).
- **Brazo de Fragua y Seguidilla** (motor 8): Brazo de Fragua se anuncia en el primer ataque, antes de la
  esquiva, y pega x2,5 si entra; esquivado o parado, se pierde (era x2 al primer golpe que entraba, y era la
  misma maña que el Zurriagazo de entonces sin poder fallar). La Seguidilla (`flurry`, id `zurriagazo`; se
  llamó Zurriagazo) ataca tres veces seguidas con `attack()`, cada una con su esquiva, combo y contra; para
  si alguien cae. El cliente da un segundo a cada ataque del turno (`repartirTiempo`), así que la tanda dura tres.
- **La Zancadilla (id `desjarrete`; se llamó Desjarrete) es una patada** (motor 8): un impacto a puños, sin combo, con `suelto` en
  `resolveAttack`: no se esquiva ni admite contraataque (sí se para). El arma de quien patea sigue en la
  mano y no se gasta.
- **2v2** (`simulateTeams`): el mismo nucleo (`run`) que el 1v1, con ids `A0 A1 B0 B1` y bichos
  `A0-pet-0`. El objetivo se sortea entre los rivales vivos (los dos peleones pesan 5, los bichos 1),
  la Zancadilla barre a uno de los dos al azar y el arma se elige contra el primer peleon rival en pie.
  Acaba cuando caen los dos peleones de un lado; los bichos de un caido siguen. Al tope de turnos gana
  el lado con mas vida sumada. `simulate.dorado.test.ts` fija la huella del 1v1: si cambia, han
  cambiado las reglas y sube `ENGINE_VERSION`.

**Desviaciones del documento, medidas:** desde el motor 8, entre peleones la esquiva es
`26 + 2,5·(agilidad del defensor − agilidad del atacante)` (con agilidades iguales, la de antes con 3; fue 3 por
punto hasta que llegó el bloqueo por fuerza);
con bichos sigue `17 + agilidad*3`. Esa fue la desviación original: `17 + agilidad*3` y no `10 + agilidad*2`
(con base 10 los fallos se quedaban en 12,6% y el objetivo es 20-35%; el ×3 es para que un
punto de agilidad valga casi lo que uno de resistencia), y el techo del clamp es 36 y no 40
(con 40, a nivel 10 los fallos se iban a 35,6%).

**Cómo se mide si un arma, maña o bicho vale la pena:** `pnpm balance` clona el mismo peleón y
le da a uno el elemento y al otro los 3 puntos de estadística que siempre se ofrecen al subir de
nivel (`frenteAPuntos`, a niveles 3, 5, 8, 10 y 20). El 50% es una elección justa; la banda es [35, 65].
La tabla de "quien lo tiene contra quien no" sale sesgada: quien tiene más elementos tiene menos
estadísticas, y casi todo cae por debajo del 50%. Las armas bajan al ~42% a nivel 10-20 por diseño:
a esas alturas ya llevas varias y solo se empuña una.

**Veredicto de `pnpm balance` (v2):** sale con 1 si una elección frente a 3 puntos, una categoría
de arma, el tope de turnos o el lado A (1v1 y 2v2) salen de su banda. La tabla sesgada se imprime
pero no cuenta, y la sensación (niveles 1, 10, 15, 20 y 30, en una tabla) son avisos. Cada elección se mide con 6000
combates (±1,2), y la que cae a menos de 2 puntos del borde, por dentro o por fuera, se repite con
otra semilla y 15000 combates y cuenta la media de las dos: son unos 135 controles, y repetir solo lo
que salía fuera dejaba pasar lo que entraba por suerte (el Camote a nivel 8 del motor 8: 35,4% al
repetir con 3000 combates, 33,8% con 15000). `pnpm balance --completo` multiplica todas las muestras
por 10 (unos 4 minutos, a mano antes de un cambio de motor; CI tarda unos 45 s). También son avisos las **salidas de nivel 1**
(`salidasNivel1`): cada maña de salida y cada estadística en 5 o más en [40, 60], y como mucho 10
puntos entre la mejor y la peor estadística alta. Informa además, sin contar: la elección contra el campo
(`frenteAPuntosEnCampo`, el mismo rival al azar para las dos versiones; 0 = justo) y lo que vale un
punto de cada estadística por nivel (`valorDePunto`). La primera arma vale mucho más que las
siguientes: contra el campo, una segunda arma rinde 13-16 puntos menos que 3 de estadística.

**Cómo se mide el equilibrio entre categorías:** cara a cara, con ambos armados y armas de
distinta clase. Medir "tener arma contra no tenerla" da 86% para cualquier categoría,
porque mide que un arma vale más que una maña, no que una categoría domine a otra.

## Ajustes de reglas

`plan.md` §6 y §7 llevan marcadas con _(Ajustado en Fase 1)_ las reglas que cambiaron
al medir el balance. Si vuelves a tocar los números del catálogo, corre `pnpm balance`:
es la única forma de saber si un cambio rompe algo.
