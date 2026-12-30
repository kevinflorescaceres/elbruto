# Historia de los motores de combate

Qué cambió en cada `ENGINE_VERSION` y por qué, con lo que se midió. **Solo hace falta para entender una decisión
antigua o antes de deshacerla**: las reglas vigentes están en `combate.md` §4 y en `.claude/rules/combate.md`.

Al subir de motor, la historia va aquí y en esos dos archivos queda solo la regla nueva.

## Hasta el motor 4

- **Vida:** la fórmula de partida era `50 + aguante·6`, sin término por nivel. En el motor 4 la base bajó a 30 y el
  término por nivel pasó de 1,5 a 3: al quitar el redondeo de la fuerza subió el daño a nivel 10.
- **Daño:** desde el motor 4 el aporte de la fuerza no se redondea; se trunca una sola vez, tras el ±20%.
- **Puños a 6** (eran 3): el nivel 1 pasó a empezar sin arma, y con 3 el combate se iba a ~37 impactos. Con 6
  vuelve a ~21, como cuando había arma por defecto.
- **Esquiva:** `17 + agilidad*3` y no el `10 + agilidad*2` del documento. Con base 10 los fallos se quedaban en el
  12,6% (objetivo, 20-35%), y el ×3 es para que un punto de agilidad valga casi lo que uno de resistencia. El techo
  es 36 y no 40: con 40, a nivel 10 los fallos se iban al 35,6%.
- **Combo:** era `agilidad*2`, luego `agilidad*3`.

## Motor 5

- Las pasivas dejan de ser bonus fijos («+N a una estadística») y pasan a dispararse en un momento del combate:
  Cuero Curtido, Resuello, Pies Ligeros y Brazo de Fragua. El bonus fijo ya lo da subir de nivel.
- La armadura de Callo Viejo (2 puntos) frena **cada** impacto; antes, solo el primero.

## Motor 6

- Las arrojadizas traen `stock`: antes eran infinitas. Las armas de mano pueden romperse (`breakChance`).
- Daños para compensar: la Banqueta, de 18 a 22, porque se rompe a menudo; la Botija, de 10 a 24, porque se lanza
  una sola vez; el Cascote (hoy Camote), de 9 a 10, porque ya no es infinito.

## Motor 7

- **Un lanzamiento no encadena.** Antes una botija que reventaba podía pegar tres veces, y los impactos de más no
  gastaban tiro: con la agilidad de quien lanza (15 de media; entonces el combo salía de ella), encadenaba al tope
  del 45%.
- **Escalado de las arrojadizas**, de 70 a 110 (los Cuchillos, de 60 a 100): sin combo perdían entre el 21% y el 24%
  de su daño. Se compensó en el escalado y no en el daño base porque el combo venía de la agilidad y crecía con el
  nivel; subir la base las disparaba a nivel 1 (62% entre categorías) sin llegar a nivel 20. Desde el motor 8 el
  combo sale de la velocidad: **falta ver si el escalado sigue haciendo falta**.
- Llega la Hachuela, la primera arma de mano que se lanza.
- **Elección de arma** (`weaponScore`): pasa a hacer la misma cuenta que el golpe. Antes contaba solo la fuerza, y
  con el escalado de 110 daba la arrojadiza al peleón fuerte, que luego pegaba con su poca agilidad.

## Motor 8

- **Vida**, de `30 + 6·aguante` a `40 + 5·aguante` (más 3 por nivel): a nivel 1 un punto de aguante valía el triple
  que uno de agilidad. Las dos rectas se cruzan en aguante 10. Con 2 o 2,5 por nivel los combates quedaban por
  debajo de los objetivos desde el nivel 10.
- **Combo**, de la agilidad a la velocidad. La agilidad daba esquiva, acierto y combo, y era la estadística que más
  valía en todos los niveles; la velocidad solo daba el intervalo y era la que menos. Así cada una tiene un papel:
  Reflejos es que no te toquen y acertar; Ritmo (se llamó Brío), pegar más veces.
- **Armadura**, de 2 puntos fijos a un 15%: restar 2 pesaba un tercio a nivel 1 y nada a nivel 30.
- **Esquiva entre peleones**, por diferencia de agilidad. Con la del defensor sola, desde el nivel 15 casi todos
  estaban en el techo y un punto de agilidad no valía nada. Primero fue 3 por punto; bajó a 2,5 con el bloqueo por
  fuerza, porque la agilidad era la que más valía por punto y el Camote quedaba fuera de la banda.
- **Bloqueo por fuerza**, flojo a propósito: con una base para todos o 2 por punto, la fuerza (que ya da el daño)
  pasaba a ser la mejor estadística, y cada bloqueo tira la rotura del arma del atacante. Antes solo paraba Mano Zurda.
- **Contraataque por reflejos**, relativo como la esquiva para que no crezca con el nivel. Antes solo contestaban el
  arma larga y Revire. Con una arrojadiza en la mano, contestar pasa a ser lanzarla: antes pegaba de cerca con ella.
- **Brazo de Fragua**, x2,5 en el primer ataque y se pierde si no entra. Era x2 al primer golpe que entraba: la misma
  maña que el Zurriagazo de entonces, sin poder fallar.
- **Zurriagazo pasa a Seguidilla** (id `zurriagazo`) y ataca tres veces; antes, el siguiente golpe pegaba x2.
- **Desjarrete pasa a Zancadilla** (id `desjarrete`) y su golpe es una patada a puños. Antes era con el arma en mano,
  con su combo y su rotura. Al principio la patada se esquivaba y se contestaba como cualquier golpe, y la maña
  quedaba bajo el 35% a nivel 3.
- **Bichos con velocidad.** Antes cada uno traía su intervalo (80, 105 y 130) y encadenaba con la agilidad. Con 7 y 3
  de velocidad, Chucho y Mastín muerden a 76 y 100 y encadenan 21 y 9 (antes 15 y 6): un poco más, para que se sigan
  leyendo «rápido» y «cadencia normal».
- **Armas:** la Vara de Fresno, de 9 a 10, y la Hachuela, de 9 a 11. Con los cambios de arriba se quedaban en el 34%
  frente a 3 puntos entre los niveles 5 y 10 (la banda empieza en 35); ahora rinden como el Verduguillo y la Porra.
  La Hachuela necesita más porque se lanza y se queda en el suelo. El Camote, de 10 a 11: con el bloqueo por fuerza se
  quedaba en el 35,2% a niveles 8 y 10, justo en el borde.
- **`pnpm balance` (v2)** repite con otra semilla y 15000 combates lo que cae a menos de 2 puntos del borde, por
  dentro o por fuera. Repetir solo lo que salía fuera dejaba pasar lo que entraba por suerte: el Camote a nivel 8
  daba 35,4% al repetir con 3000 combates y 33,8% con 15000.
- **Objetivo de acciones totales** (`combate.md` §3), de 20-40 a 15-20 a nivel 1.

## Motor 9

Para que valga la pena llevar varias armas. Con el motor 8, a nivel 10 el 43% de las peleas se hacían con una sola, y
quien cogía siempre armas ganaba el 39% a nivel 10 y el 30% a nivel 30; quien cogía siempre mañas, el 78% a nivel 30.

- **Manejo:** arma de partida, rotación y puños los elige el dueño. Antes, `drawWeapon` pedía siempre la mejor, que ya
  estaba en la mano, y no se rotaba nunca. Sacar un arma gastaba el turno y descartaba la anterior.
- **Rotar no bastaba:** daba variedad, pero coger armas solo mejoraba 2 o 3 puntos. Lo que lo arregló fue la
  **sorpresa** (×1,3 al sacar) y, sobre todo, **1 punto con cada arma**: cada una costaba 3 y solo se empuña una.
- **Rotura**, de 1-8% (30 la Banqueta) a 8-28%. Sola casi no mueve las victorias: hace más útil la segunda arma y peor
  la primera. Se subió por variedad.
- **Lanzar** cualquier arma: neutro en balance. Las dos condiciones evitan quedarse a puños sin haberlo elegido.
- **Vida**, 8 por nivel desde el 11 (eran 3). Con 3 o 4 el balance era el mismo; cambia la duración (unos 48 s a nivel 30 y 61 s a nivel 50). El objetivo de no alargar la pelea con el nivel se quitó.
- **Mañas:** sueltas eran justas hasta nivel 50; lo que rompía era acumularlas, y más en peleas largas. Se probó a bajar
  Levantamuertos (50 a 35), Mano Zurda y Callo Viejo (15 a 10): a nivel 50 seguían ganando el 66%. Se optó por un cupo
  (3, 4 desde el nivel 25, 5 desde el 50) y un punto medio: Levantamuertos 40, Mano Zurda y Callo Viejo 12.
- **El cupo cuenta las prendidas**, no las que tienes: si te salen tres flojas, tiene que poder llegar la que esperas.
  Cambiar una floja por una buena gana del 42 al 55% contra los 3 puntos (niveles 10 a 30, antes del recorte); coger
  todas las que salen, el 17% a nivel 20. Por eso `growTo` no coge una que no le cabe, y la pantalla de subida lo avisa.
- **Armas garantizadas a nivel 3 y 5.** Rotar no servía de nada a nivel bajo: a nivel 5 solo el 15% tenía dos armas.
  Dar una pesada a nivel 3 descompensaba (56% entre peleones de una sola arma, y las demás 47-49%); a nivel 5 ya no
  (52-53% las parejas con pesada, 46-48% las demás). El precio es un escalón: el de nivel 2 le gana al de 3 el 13% (era
  el 25%), y el de 4 al de 5, el 20% (era el 28%).
- **Partida al azar por defecto.** Con «la mejor», el 98% de las peleas a nivel 10 abría con la misma arma que la
  anterior; al azar, el 32%, y las victorias no cambian.
- **2 puntos desde la tercera arma.** Con 1, la 4.ª y la 5.ª ganaban el 43-46% contra los 3 puntos; con 2, el 47-53%.
  Dar 2 con todas hundía a quien solo sube puntos (35% a nivel 20).
- **Los puntos del arma, donde quiera el dueño.** Primero iban a la estadística de su clase (ligeras, Ritmo; medias y
  pesadas, Fuerza; largas, Aguante; de tirar, Reflejos). Kevin no quiso atar una cifra a cada arma, y además torcía el
  balance: buena parte de lo que ganaban las de tirar era su punto de Reflejos. Al elegirlo, frente a los 3 puntos pasan
  del 55-59% al 51-55% a nivel 10-20, y las largas del 38-45% al 44-47%. Quien ya tenía armas reparte los suyos una vez
  en la ficha (`puntosPorRepartir`), sin dejar de pelear.
- **Peso desde la tercera**, de 10 a 17. Quitar la rebaja (35), antes de la entrega y de los 2 puntos, dejaba a quien
  coge siempre armas en el 32% a nivel 30.
- **Puños, combo de 12 a 22.** Subir el daño a 7 u 8 acortaba el nivel 1 y los dejaba casi como un arma (45-48%).
- **Vida**, de `40 + 3 por nivel` a `50 + 4` hasta el nivel 10. Con todos armados, las peleas de nivel 3 a 10 bajaban a
  11-12 acciones; ahora, 13-15. Va en la base de todos: solo desde el nivel 3 agrandaba el escalón con el 2.
- **Vida, en curva.** Tres puntos de Aguante daban 9 puntos de victorias a nivel 10 y 6 al 20, la mitad que los demás.
  Que cada punto valga más al subir lo arregla en parte (12 y 7-8), pero sin freno dispara a quien vive de mañas: con
  +0,2 o +0,3 por nivel ganaba el 74-81% a nivel 50; con +0,1, el 65%. Por eso se aplana (`7,5 − 25/(nivel+9)`): 61%,
  cuando era el 55%. Una versión con tramos (+0,1 hasta el 20, y 7 por nivel desde el 11) medía lo mismo; se prefirió la
  curva, que además quita el salto del nivel 11. Precio: los bichos se pagan en Aguante y pierden 2-6 puntos a nivel 20.
- **Zancadilla, la patada pega ×2.** Ganaba el 38-39% contra los 3 puntos; ahora, el 43-47%. Con ×3, el 50-55%.
- **Combo por diferencia de ritmo**, como la esquiva. Con el ritmo propio solo, el 66% de las armas de mano estaba en el
  tope de 45 a nivel 20 y el 93% a nivel 30: una Tranca encadenaba igual que un Afilador y el ritmo dejaba de valer.
  Ahora encadena el 20-22% de los golpes que entran desde el nivel 10 (era el 30-36%). Bajar a 2 por punto solo retrasaba
  el tope. Se probó a frenarlo con otra estadística del rival: Reflejos ya es la que más vale (18 puntos de victorias por 3
  puntos a nivel 10, contra 9 de Aguante), y Aguante era la que mejor igualaba las cuatro, pero su nombre dice resistir
  el golpe, no evitar el siguiente. Kevin eligió ritmo contra ritmo.
- **Segundo Aire, de 12 a 8 de ritmo.** Con el combo por diferencia, sus 12 también le quitaban 36 puntos de combo al
  rival: a nivel 1 ganaba el 66%. Con 8, el 58%, lo mismo que antes.
- **Quien ya tenía más mañas de las que caben** (seis peleones el 2026-12-24) elige cuáles se quedan y gana 3 puntos por
  cada una que deja (`dejarManas`). Sin compensar, el de seis mañas ganaba el 4% a su nivel. Darle los puntos sin
  quitarle las mañas igualaba hasta el nivel 24, pero al 25 se le prendía una ya cobrada: el 67% contra quien eligió
  puntos desde el principio, y el 78% a nivel 51.
- **Mejorar mañas**, pendiente: una mejora pequeña da el 39-46% contra 3 puntos y una grande (Mano Zurda 15 a 27,
  Levantamuertos 50 a 85) el 44-53%, pero a nivel 50 quien vive de mañas sube del 70 al 77% contra quien solo sube puntos.

## Motor 10

- **El primer turno es para el arma con la que empieza:** en él no se rota ni se lanza un arma de mano. Lo pidió Kevin:
  el dueño elige con qué empieza y a veces el peleón la cambiaba o la tiraba sin haberla usado. Las arrojadizas sí se
  lanzan, porque no tienen otra forma de atacar, y quien perdió la suya antes de ese turno puede sacar otra.

## Motor 11

- **La Defensora**, el arma del primero de la competencia de ayer, solo cuando lo atacan. `simulate` no cambia y la huella
  del 1v1 tampoco: el arma va en la copia de quien defiende (`conArmaDeCampeon`), y la versión sube para saber desde qué
  peleas existe. Atacando ayudaría a volver a ganar la competencia, y por eso no la usa.
- **Daño 8 y fuerza 150:** poca base y mucho de la fuerza, para que ayude parecido en todos los niveles. Quien defiende
  gana, entre iguales, el 56 % a nivel 3, el 54 % a 5 y a 8, el 56 % a 12 y el 59 % a 20 (8000 peleas por nivel; sin ella,
  el 49-50 %). Con daño 9 eran entre 1 y 3 puntos más y Kevin pidió bajarlo un poco; con 7, a nivel 5 ya no valía nada (50 %).
  Con daño 11 y fuerza 80, como una larga normal, desde el 8 tampoco valía nada. A nivel 1 y 2 da el 68 y el 65 %: una primera
  arma vale mucho contra quien va a puños.
