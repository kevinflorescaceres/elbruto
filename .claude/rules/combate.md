---
paths:
  - 'packages/engine/**'
  - 'combate.md'
---

## El combate

Las reglas vigentes (motor 11). `combate.md` manda sobre la sección 6 de `plan.md` donde haya conflicto, y su §4 trae
las tablas por arma, maña y bicho. Por qué cada número es el que es y qué se probó antes: `docs/historia-motores.md`,
**solo si vas a cambiar o deshacer una regla**. Al subir de motor, la historia va ahí, no aquí.

- **Vida** `floor(50 + resistencia*(7,5 − 25/(nivel+9)) + nivel*(4 + 0,03*nivel))`: curva, sin tramos. Las peleas se
  alargan al subir a propósito (motor 9), para que se usen varias armas.
- **Intervalo** `round(intervalo*100 / (10 + velocidad))`, con un ±18% de azar. Sin ese
  azar, dos peleones iguales alternan en lockstep y nunca encadenan dos acciones.
- **Combos**: hasta 3 impactos, cada uno al 70% del **anterior** (no de la base), con probabilidad
  `comboRate + 9 + 3·(velocidad propia − la del rival)` entre peleones, y `comboRate + velocidad*3` con un bicho de por
  medio (`comboDe`); entre 0 y 45%. Es la velocidad del momento, así que Resuello también sube el combo. Los
  bichos también encadenan con su velocidad, que además acelera su mordisco común (130).
- **Daño**: el aporte de la fuerza no se redondea; se trunca una sola vez, tras el ±20%. La armadura frena **cada**
  impacto en **porcentaje** (`round(golpe·(100−armadura)/100)`), con mínimo 1.
- **Nivel 1**: sin arma, con una maña al azar que nunca es la Zancadilla (`desjarrete`) (no hay nada que
  desarmar). Por eso los puños pegan 6 y no 3, y encadenan más que ningún arma (`comboRate` 22).
- **Armas garantizadas** (motor 9): a nivel 3 una por sorpresa (`addXp` la da), a nivel 5 elige una de dos
  (`armasAElegir`, van en `LevelUpChoice.armas`). Quien crece sin jugador usa `entregarArma`: si escribes otro
  bucle que suba niveles, llámala, o medirás peleones que no existen.
- **Defensa** en orden: esquiva → bloqueo → contraataque.
  - Esquiva entre peleones: `26 + 2,5·(agilidad del defensor − la del atacante)`; con bichos, `17 + agilidad*3`.
    Menos la precisión del arma, entre 5 y 36.
  - Bloqueo: Mano Zurda más, entre peleones, `clamp(fuerza propia − la del atacante, 0, 10)`. Flojo a propósito:
    más fuerte, la fuerza dominaba y las armas se rompían más.
  - Contraataque tras **esquivar**: entre peleones `clamp(5 + 2·(agilidad propia − la del atacante), 0, 20)`, más 25
    con un arma larga en la mano, más Revire. Revire también responde tras **encajar** un golpe (solo su
    porcentaje). Con una arrojadiza en la mano, contestar es lanzarla (`contestar`).
- **Arrojadizas**: solo se lanzan, traen `stock` tiros por combate (las de uno revientan al
  lanzarse) y el daño escala con agilidad.
- **Lanzar**: un solo impacto, sin combo y sin acercarse (`lanzado` en `resolveAttack`). No se ata a la categoría:
  `comboRate` es el extra del arma sobre la velocidad, y un 0 no quiere decir "no encadena" (las pesadas también
  tienen 0 y encadenan). Todas las de mano tienen `throwWeight` (motor 9), pero solo se lanzan si queda otra arma
  y nunca con «No la suelta» (`pesoDeLanzar`): lanzada pega ×1,25 (`LANZAR_ARMA_DE_MANO`) y se queda en el
  suelo el resto del combate, sin romperse.
- **Elección de arma** (`weaponScore`): daño esperado por tiempo con la misma cuenta que el golpe (`aporteDe`,
  `comboDe`). Si cambias una, cambia la otra.
- **Rotura**: `breakChance` se tira en cada impacto que conecta (el bloqueo cuenta, la
  esquiva no) y corta el combo. Rota o agotada, evento `weaponLost` y a puños; con armas encima,
  sacar otra pesa 60.
- **Manejo de armas** (motor 9, `Brute.manejo`): partida (al azar por defecto), rotación (0 / 14 / 30) y puños. Al rotar, largas y pesadas
  caen (`soltada`) y las demás se guardan. Se saca y se ataca en el mismo turno, ×1,3. En su primer turno
  (`estrenado`, motor 10) no se rota ni se lanza un arma de mano; una arrojadiza sí, y sin arma se puede sacar otra. `aPunos` separa ir a puños
  por elección de haberse quedado sin arma.
- **La Defensora** (motor 11, `ARMA_CAMPEON`) va aparte de `WEAPONS`: la pone el servidor con `conArmaDeCampeon` en la copia del
  primero de ayer cuando lo atacan en 1v1. `pnpm balance` no la mide; sí `campeon.test.ts`.
- **Cada arma da puntos** a la estadística que elija su dueño (`puntosDeArma`; `applyLevelUpOption` falla sin ella; quien
  crece sin jugador la sortea, `aplicarAlAzar`, y `growBot` prueba las cuatro): 1 las dos primeras, 2 desde la tercera, que
  además se ofrece la mitad (peso 17). De las mañas
  que tiene lleva prendidas las que caben (`manasActivas`, `cupoDeManas`: 3, 4 desde el nivel 25, 5 desde el 50). Con el
  cupo lleno salen la mitad (peso 17). Lo que se ofrece no mira cuáles están apagadas: apagar una volvería a tirar.
- **Mascotas**: cuestan resistencia (2/3/6), así que tener bicho te hace más frágil.
- **Mañas de disparo**: ninguna maña da "+N a una estadística", que ya lo da subir de nivel. Las que se disparan lo
  dicen en el log con un evento `skill`, que el lienzo pinta con su nombre flotando. Trago Largo solo se bebe por
  debajo de la mitad de vida.
- **Brazo de Fragua** se anuncia en el primer ataque, antes de la esquiva, y pega x2,5 si entra; esquivado o parado,
  se pierde.
- **Seguidilla** (`flurry`, id `zurriagazo`) ataca tres veces seguidas con `attack()`, cada una con su esquiva, combo
  y contra; para si alguien cae. El cliente da un segundo a cada ataque del turno (`repartirTiempo`), así que la
  tanda dura tres.
- **Zancadilla** (id `desjarrete`): el rival pierde el turno y el arma, y recibe una patada ×2: un impacto a puños, sin
  combo, con `suelto` en `resolveAttack`: no se esquiva ni admite contraataque (sí se para). El arma de quien patea
  sigue en la mano y no se gasta.
- **2v2** (`simulateTeams`): el mismo nucleo (`run`) que el 1v1, con ids `A0 A1 B0 B1` y bichos
  `A0-pet-0`. El objetivo se sortea entre los rivales vivos (los dos peleones pesan 5, los bichos 1),
  la Zancadilla barre a uno de los dos al azar y el arma se elige contra el primer peleon rival en pie.
  Acaba cuando caen los dos peleones de un lado; los bichos de un caido siguen. Al tope de turnos gana
  el lado con mas vida sumada.
- `simulate.dorado.test.ts` fija la huella del 1v1: si cambia, han cambiado las reglas y sube `ENGINE_VERSION`.

## Balance

Si tocas los números del catálogo, corre `pnpm balance`: es la única forma de saber si un cambio rompe algo.

**Cómo se mide si un arma, maña o bicho vale la pena:** `pnpm balance` clona el mismo peleón y
le da a uno el elemento y al otro los 3 puntos de estadística que siempre se ofrecen al subir de
nivel (`frenteAPuntos`, a niveles 3, 5, 8, 10 y 20). El 50% es una elección justa; la banda es [35, 65].
La tabla de "quien lo tiene contra quien no" sale sesgada: quien tiene más elementos tiene menos
estadísticas, y casi todo cae por debajo del 50%. Frente a 3 puntos (motor 9), las armas de mano quedan en
43-50% a nivel 10-20 y las arrojadizas en 51-55%.

**Veredicto (v3):** sale con 1 si una elección frente a 3 puntos, una categoría de arma, el tope de turnos o el
lado A (1v1 y 2v2) salen de su banda. La tabla sesgada se imprime pero no cuenta, y la sensación (niveles 1 a
100) son avisos. Cada elección se mide con 6000 combates (±1,2), y la que cae a menos de 2 puntos del borde, por
dentro o por fuera, se repite con otra semilla y 15000 y cuenta la media de las dos. `pnpm balance --completo`
multiplica todas las muestras por 10 (unos 4 minutos, a mano antes de un cambio de motor; CI tarda unos 45 s).
También son avisos las **salidas de nivel 1** (`salidasNivel1`): cada maña de salida y cada estadística en 5 o más en
[40, 60], y como mucho 10 puntos entre la mejor y la peor estadística alta. Informa además, sin contar: la elección
contra el campo (`frenteAPuntosEnCampo`, el mismo rival al azar para las dos versiones; 0 = justo) y lo que valen
tres puntos de cada estadística por nivel (`valorDeTresPuntos`). La primera arma vale más que las siguientes; por eso
desde la tercera dan 2 puntos y no 1 (`puntosDeArma`).

**Lo que el v3 mide sin contar para el veredicto** (antes se daba por supuesto): las categorías a niveles 5, 10 y 20 con
una sola arma (aviso si salen de [40, 60]; el nivel 1 sí cuenta); la elección con peleones que cogen el elemento el
25 % o el 75 % de las veces y no a cara o cruz (aviso si sale de [35, 65]); las victorias contra −1 a +3 niveles
(`porDiferencia`); subir siempre con el mismo plan
(`porEstrategia`, aviso fuera de [40, 60]: un elemento suelto puede ser justo y repetirlo no); y la sensación con bichos y en 2v2. Las categorías y el lado A cerca de su borde también se repiten.

**Cómo se mide el equilibrio entre categorías:** cara a cara, con ambos armados y armas de
distinta clase. Medir "tener arma contra no tenerla" da 86% para cualquier categoría,
porque mide que un arma vale más que una maña, no que una categoría domine a otra.
