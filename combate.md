# COMBATE.md — Ajuste del motor para acercarlo a la sensación del original

Documento para la fase de pulido. Complementa la sección 6 de `PLAN.md` y la reemplaza donde haya conflicto.

**Restricción previa (sección 11 de `PLAN.md`):** las fórmulas, curvas y números son mecánicas y se pueden replicar. Los **nombres** de armas, habilidades y mascotas siguen siendo originales de este proyecto. No copiar tablas de datos de repositorios con licencia GPL/AGPL: implementar a partir de las reglas descritas aquí.

---

## 1. Qué hace que el combate "se sienta" como el original

No son los números exactos, son cinco propiedades estructurales. Si faltan, el combate se siente distinto aunque las cifras coincidan.

1. **Golpes múltiples (combos).** Una acción de ataque puede producir 2 o 3 impactos seguidos. Es lo que hace que las armas rápidas se vean rápidas. Depende de la velocidad (Ritmo; se llamó Brío) y del arma _(de la agilidad hasta el motor 8)_.
2. **Turnos consecutivos.** No hay alternancia estricta. Con velocidad alta y arma de intervalo bajo, un luchador ataca varias veces antes de que el rival responda.
3. **El arma se pierde.** Las armas se lanzan, se descartan al cambiar y se pueden desarmar. El luchador vuelve a puños o saca otra. Esto crea variación dentro del mismo combate.
4. **Fallar es frecuente.** Esquivar, bloquear y contraatacar ocurren seguido. Un combate sin fallos se ve plano.
5. **Ritmo espacial.** Los luchadores se acercan para golpear y retroceden después. La pausa entre acciones es parte del ritmo.

---

## 2. Datos verificados del juego original

Estos valores están documentados públicamente y conviene respetarlos tal cual.

### Vida

- **Vida base: 50.**
- **Cada punto de resistencia (endurance) da +5 de vida** (+6 con base 30 hasta ENGINE_VERSION 7).
- **Cada nivel da +3 de vida** (+1,5 hasta ENGINE_VERSION 4), independiente de la resistencia.
- La resistencia que dejan los bichos no baja de 0. La vida mínima posible de un luchador es 43.
- En la práctica un luchador nivel 1 tiene alrededor de **58 de vida** (base 40 + 3 puntos de resistencia + 3 del nivel).

La fórmula actual del proyecto (`50 + endurance * 6`) es correcta. **Falta agregar el término por nivel.**

```
maxHp = floor(40 + endurance * 5 + level * 3)   # 30 + 6 hasta el 7; 50 y 1.5 hasta el 4
```

### Estadísticas iniciales

- Cuatro estadísticas: resistencia, fuerza, agilidad y velocidad.
- Promedio **~3 puntos por estadística** en nivel 1, repartidos al azar.

### Qué controla cada estadística

- **Fuerza:** daño de casi todos los ataques.
- **Agilidad (Reflejos):** esquivar y acertar, contada contra la del rival. Además, es la estadística principal del daño de las armas arrojadizas (la fuerza influye menos). Hasta el motor 8 daba también la probabilidad de combo.
- **Velocidad (Ritmo; se llamó Brío):** el intervalo entre acciones y, desde el motor 8, la **probabilidad de combo**: pegar más veces, más a menudo y seguidas. Más velocidad significa más probabilidad de volver a atacar inmediatamente después de atacar.
- **Resistencia:** solo vida.

### Categorías de arma

- **Rápidas:** intervalo bajo, alta tasa de combo, difíciles de esquivar. Daño bajo.
- **Pesadas:** daño alto, intervalo alto, precisión más baja.
- **Largas:** tasa de contraataque elevada.
- **Arrojadizas:** cantidad ilimitada, solo se lanzan, el daño escala con agilidad.

### Progresión

- Al subir de nivel siempre hay **al menos una opción de estadística**, y esa opción es **+3 a una estadística** o un reparto **+2 / +1** entre dos.
- La otra opción puede ser arma, habilidad o mascota.

---

## 3. Objetivos de sensación (medibles)

Estos son los números a los que hay que llegar. Son objetivos propios, no datos del original: ajustar las constantes hasta cumplirlos usando el script de balance.

Combate entre dos luchadores nivel 1 sin mascotas:

| Métrica                                             | Objetivo         |
| --------------------------------------------------- | ---------------- |
| Impactos totales en el combate                      | 12 a 25          |
| Acciones totales (incluye fallos y cambios de arma) | 15 a 20 (era 20 a 40); 17 a 23 desde el nivel 10 y 19 a 26 desde el 20 |
| Daño medio por impacto                              | 5 a 12           |
| Duración de la animación                            | 25 a 45 segundos |
| Combates que llegan al tope de turnos               | < 0.5%           |
| Acciones con combo (2+ impactos)                    | 10% a 25%        |
| Ataques que no conectan (esquiva o bloqueo)         | 20% a 35%        |
| Racha máxima de un luchador sin que el rival actúe  | 2 a 4 acciones   |

Nivel 10 contra nivel 10: mismo número de impactos aproximado, no más. La progresión debe subir daño **y** vida en paralelo, para que los combates no se acorten ni se alarguen con el nivel.

---

## 4. Implementación actual en el motor (ENGINE_VERSION 5)

> **Nota:** Las desviaciones respecto al documento original de diseño están medidas y justificadas. Ver `CLAUDE.md` §§108–150 para el detalle numérico y la trazabilidad al script `pnpm balance`.

### 4.1 Vida

```
maxHp = floor(40 + endurance * 5 + level * 3)
```

_(Ajustado en el motor 8: con `30 + 6·aguante`, a nivel 1 un punto de aguante valía el triple que uno de agilidad. Las dos rectas se cruzan en aguante 10. Con 2 o 2,5 por nivel los combates quedaban por debajo de los objetivos desde el nivel 10.)_

- La base cambió de 50 a 30 en ENGINE_VERSION 4; el término por nivel pasó de 1.5 a 3 al quitar el redondeo de la fuerza. Ver `packages/engine/src/brute.ts:54`.

### 4.2 Combos

Nuevo mecanismo en la resolución de un ataque. Tras un impacto exitoso, tirar de nuevo:

```
comboChance = weapon.comboRate + speed * 3   // en porcentaje (agility * 3 hasta el motor 8, y agility * 2 antes)
comboChance = clamp(comboChance, 0, 45)
```

_(Motor 8: el combo pasa de la agilidad a la velocidad. La agilidad daba esquiva, acierto y combo, y era la estadística que más valía en todos los niveles; la velocidad solo daba el intervalo y era la que menos. Así cada una tiene un papel: Reflejos es que no te toquen y acertar; Ritmo, pegar más veces. Los bichos encadenan con su velocidad, como los peleones (ver §4.8). Resuello sube la velocidad en pleno combate, y con ella el combo.)_

- Máximo 3 impactos por acción.
- Cada impacto adicional hace **70% del daño** del anterior.
- Cada impacto adicional se tira de nuevo contra la misma probabilidad.
- Cada impacto genera su propio evento `hit` + `damage`, para que el cliente pueda animar la secuencia.
- **Un lanzamiento no encadena** _(motor 7)_: sea arrojadiza o un arma de mano lanzada, es un solo impacto. Antes una botija que reventaba podía pegar tres veces, y los impactos de más no gastaban tiro: con la agilidad de quien lanza (15 de media; entonces el combo salía de ella), encadenaba al tope del 45%.
- `comboRate` es el **extra del arma** sobre lo que da la velocidad, no un interruptor: con 0 se encadena igual por velocidad. Por eso lo de no encadenar al lanzar va aparte.
- `comboRate` por categoría (valores actuales en `catalog.ts`):
  - rápida: 16–19 (chaira 19, puntilla 16)
  - media: 8–12 (jifero 12, hachuela 9, porra 8)
  - larga: 4–7 (verduguillo 7, vara 6, chuzo 4)
  - pesada: 0
  - arrojadiza: 0
  - puños: 12

### 4.3 Intervalo y turnos consecutivos

```
delay = round(weapon.interval * 100 / (10 + speed))
```

Valores de `interval` **actuales en `catalog.ts`** (ajustados por balance, distintos del documento de diseño):

| Arma                  | Categoría   | Interval |
| --------------------- | ----------- | -------- |
| Puños                 | rápida      | 66       |
| Chaira                | rápida      | 50       |
| Puntilla              | rápida      | 56       |
| Jifero                | media       | 76       |
| Porra de Corchete     | media       | 84       |
| Verduguillo           | larga       | 88       |
| Chuzo de Sereno       | larga       | 102      |
| Vara de Fresno        | larga       | 86       |
| Banqueta de Taberna   | pesada      | 132      |
| Tranca de Portón      | pesada      | 150      |
| Hachuela              | media       | 80       |
| Camote                | arrojadiza  | 64       |
| Botija de Vino        | arrojadiza  | 76       |
| Garrafa de Greda      | arrojadiza  | 90       |
| Cuchillos de Tiro     | arrojadiza  | 56       |

Efecto buscado: con velocidad 3 y arma rápida, el luchador acumula rachas de 2 a 4 acciones seguidas. Verificarlo con el script de balance, no a ojo.

### 4.4 Iniciativa inicial

Al comenzar el combate, el tiempo inicial de cada luchador se sortea con el PRNG en un rango pequeño en vez de empezar ambos en 0, para que el primer golpe no sea siempre del mismo lado. Ver `simulate.ts:200-210`.

### 4.5 Daño

```
base    = weapon.damage + strength * weapon.strengthScale / 100     # sin floor desde ENGINE_VERSION 4
variado = floor(base * rand(80, 120) / 100)
final   = max(1, round(variado * (100 - defender.armor) / 100))   # porcentaje desde ENGINE_VERSION 8 (antes, puntos fijos); en cada impacto desde el 5
```

Para armas arrojadizas, sustituir la fuerza por `agility * 0.7 + strength * 0.3` en el término de escalado.

**Daño base actual por arma** (valores en `catalog.ts`, ajustados por balance):

| Arma                  | Daño | Categoría   | StrengthScale |
| --------------------- | ---- | ----------- | ------------- |
| Puños                 | 6    | rápida      | 60            |
| Chaira                | 6    | rápida      | 60            |
| Puntilla              | 7    | rápida      | 62            |
| Jifero                | 9    | media       | 75            |
| Porra de Corchete     | 10   | media       | 85            |
| Verduguillo           | 10   | larga       | 80            |
| Chuzo de Sereno       | 13   | larga       | 95            |
| Vara de Fresno        | 10   | larga       | 75            |
| Banqueta de Taberna   | 22   | pesada      | 110           |
| Tranca de Portón      | 22   | pesada      | 130           |
| Hachuela              | 11   | media       | 80            |
| Camote                | 11   | arrojadiza  | 110           |
| Botija de Vino        | 24   | arrojadiza  | 110           |
| Garrafa de Greda      | 28   | arrojadiza  | 110           |
| Cuchillos de Tiro     | 8    | arrojadiza  | 100           |

> **Motor 6:** la Banqueta pasó de 18 a 22 porque ahora se rompe a menudo; la Botija, de 10 a 24 porque se lanza una sola vez; el Cascote, de 9 a 10 porque ya no es infinito.
>
> **Motor 7:** sin combo al lanzar, las arrojadizas perdían entre el 21% y el 24% de su daño. Se compensa en el escalado (de 70 a 110; los Cuchillos, de 60 a 100) y no en el daño base: el combo venía de la agilidad y crecía con el nivel (desde el motor 8 viene de la velocidad), y subir la base las disparaba a nivel 1 (62% entre categorías) sin llegar a nivel 20.
>
> **Motor 8:** la Vara de Fresno pasa de 9 a 10 y la Hachuela de 9 a 11. Con la esquiva relativa, el combo del ritmo y la armadura en porcentaje, las dos se quedaban en el 34% frente a 3 puntos entre los niveles 5 y 10 (la banda empieza en 35); ahora rinden como el Verduguillo y la Porra. La Hachuela necesita más porque se lanza y se queda en el suelo. Con el bloqueo por fuerza, el Camote pasa de 10 a 11: se quedaba en el 35,2% a niveles 8 y 10, justo en el borde.

> **Nota:** Puños vale 6 (no 3) desde que el nivel 1 empieza sin arma; con 3 el combate se iba a ~37 impactos. Con 6 vuelve a ~21, como cuando había arma por defecto.

### 4.6 Defensa

Resolver en este orden y registrar el evento correspondiente:

1. **Esquiva:** entre peleones, `clamp(26 + (defender.agility - attacker.agility) * 2.5 - weapon.accuracyBonus, 5, 36)` por ciento (el azar tira enteros, así que el medio punto se pierde); si ataca o defiende un bicho, `clamp(17 + defender.agility * 3 - weapon.accuracyBonus, 5, 36)`.  
   (Era `10 + agility * 2`, tope 40, y luego `17 + agility * 3`. Desde el motor 8 cuenta la diferencia de agilidad: con la del defensor sola, desde el nivel 15 casi todos estaban en el techo y un punto de agilidad no valía nada. Primero fue 3 por punto de diferencia; bajó a 2,5 con el bloqueo por fuerza, porque la agilidad era la estadística que más valía por punto y el Camote quedaba fuera de la banda. Ver `dodgeChance` en `simulate.ts`.)
2. **Bloqueo:** la pasiva **Mano Zurda** da `block: 15%`, y entre peleones se suma la **fuerza**: `clamp(defender.strength - attacker.strength, 0, 10)` (motor 8; `bloqueoPorFuerza`), así que solo para por fuerza quien tiene más que su atacante. Es flojo a propósito: con una base para todos o 2 por punto, la fuerza (que ya da el daño) pasaba a ser la mejor estadística, y cada bloqueo tira la rotura del arma del atacante. Con bichos, solo Mano Zurda.
3. **Contraataque tras esquivar:** suma tres partes. Entre peleones, los **reflejos**: `clamp(5 + (defender.agility - attacker.agility) * 2, 0, 20)` (motor 8; `contraPorReflejos` en `simulate.ts`), así que con reflejos iguales es un 5% y quien tiene 3 o más puntos menos no contesta por reflejos. Un **arma larga** en la mano añade 25 (`COUNTER_LARGA`), y **Revire** su 20. Con bichos solo cuentan el arma larga y Revire.
4. **Contraataque — Revire (pasiva):** también tras **encajar un golpe**, con su 20% (sin reflejos ni arma larga, que necesitan el hueco de la esquiva).
5. Un contraataque no admite otro de vuelta y es un golpe normal (con su combo). Con una **arrojadiza** en la mano se **lanza** al que atacaba, como cualquier ataque con ella (motor 8: antes pegaba de cerca con ella). Evento `counter` y después el `attack` (o `throwWeapon` y `attack`). Ver `contestar` en `simulate.ts`.

### 4.7 Gestión de armas

Verificar que estén los cuatro casos y que cada uno emita su evento:

- Sacar un arma del inventario (acción que consume turno). Evento `drawWeapon`.
- Descartar el arma en mano para sacar otra.
- Lanzar el arma en mano: cada arma lleva `throwWeight`, el peso de la acción lanzar en el sorteo de cada turno (0 = nunca). Hoy solo la Hachuela lo tiene entre las de mano _(motor 7)_; la idea es que con el tiempo todas se puedan lanzar, cada una con su peso. Lanzada pega ×1,25, sin acercarse y sin combo, y se queda en el suelo el resto del combate: no se rompe ni se recoge. Evento `throwWeapon`. Se elige como acción aparte (su `throwWeight`, 12, frente a 60 de atacar), así que se lanza en algo más de la mitad de los combates en que se empuña.
- **Qué arma se empuña** _(motor 7)_: al empezar y al sacar otra, la de más daño esperado por unidad de tiempo contra ese rival (`weaponScore`). Cuenta igual que el golpe: el aporte de agilidad en las arrojadizas, el combo esperado (ninguno en las arrojadizas) y la armadura del rival en cada impacto, salvo con las pesadas.
- Ser desarmado por el rival: el arma cae y queda inutilizable. Evento `disarm`.
- Sin arma en mano se pelea a puños, siempre disponibles.
- **Arrojadizas con stock (motor 6):** cada una trae `stock` tiros por combate. Con stock 1 (Botija, Garrafa) revienta contra el rival al lanzarse, acierte o no; con más (Camote 3, Cuchillos 5) se agota al gastar el último. En los dos casos se pierde el resto del combate. Evento `weaponLost` con `reason: 'rota'` (stock 1) o `'agotada'`.
- **Rotura (motor 6):** cada arma de mano tiene `breakChance` (0–100), que se tira en **cada impacto que conecta**; un bloqueo cuenta como impacto y una esquiva no. Si se rompe a mitad de combo, el combo se corta ahí. Evento `weaponLost` con `reason: 'rota'`. Si el golpe tumba al rival, no se tira.

  | Arma | breakChance |
  | --- | --- |
  | Puños, arrojadizas, bichos | 0 |
  | Chaira, Puntilla, Vara de Fresno | 1 |
  | Jifero, Verduguillo | 2 |
  | Porra de Corchete | 4 |
  | Chuzo de Sereno | 5 |
  | Tranca de Portón | 8 |
  | Banqueta de Taberna | 30 |

- Quien se queda a puños con armas encima saca otra en su siguiente acción con peso 60 (frente a 12 cuando ya lleva arma): así llevar varias armas paga.

### 4.8 Mascotas

Al obtener una mascota, el luchador **pierde resistencia** (y por lo tanto vida): el coste está en `enduranceCost` de cada mascota (`catalog.ts`):

| Mascota | HP  | Daño | Precisión | Agilidad | Velocidad | **EnduranceCost** |
| ------- | --- | ---- | --------- | -------- | --------- | ----------------- |
| Chucho  | 26  | 5    | 6         | 5        | 7         | **2**             |
| Mastín  | 46  | 9    | 2         | 2        | 3         | **3**             |
| Jabalí  | 72  | 17   | -2        | 0        | 0         | **6**             |

Mínimo 0. La vida base de 40 no se ve afectada, solo la parte que viene de la resistencia.

_(Motor 8: los bichos tienen velocidad, como un peleón. Muerden con un intervalo común de 130 (`MORDISCO_INTERVALO`) que su velocidad acelera, y encadenan con ella. Antes cada uno traía su intervalo (80, 105 y 130), no tenía velocidad y encadenaba con la agilidad; con 7 y 3 muerden a 76 y 100 y encadenan 21 y 9 (antes 15 y 6): un poco más, para que se sigan leyendo «rápido» y «cadencia normal».)_

### 4.9 Habilidades — Motor 5 (pasivas de disparo)

A partir de ENGINE_VERSION 5, las pasivas no son bonus estáticos sino **disparos condicionales** que se arman/gastan durante el combate. Ver `simulate.ts` y `catalog.ts`:

| Habilidad         | Tipo    | Efecto (resumen)                                                                 |
| ----------------- | ------- | -------------------------------------------------------------------------------- |
| **Cuero Curtido** | pasiva  | Una vez por combate, el golpe que la tumbaría la deja con 1 de vida (`lastStand`). |
| **Callo Viejo**   | pasiva  | **Cada impacto** que recibe hace un 15% menos de daño (`armor: 15`). Hasta el motor 7, 2 puntos menos (y antes del 5, solo el primero). |
| **Pies Ligeros**  | pasiva  | Tras esquivar, el siguiente ataque no se esquiva y suma +15 al combo (`afterDodge`). |
| **Brazo de Fragua** | pasiva | Su primer ataque pega x2,5, y si lo esquivan o lo paran se pierde (`firstBlow: 2.5`). Hasta el motor 7, x2 al primer golpe que conectaba. |
| **Resuello**      | pasiva  | Al bajar del 30% de vida, suma +12 de velocidad el resto del combate (`secondWind`). |
| **Mano Zurda**    | pasiva  | 15% de bloquear un impacto (`block: 15`).                                        |
| **Revire**        | pasiva  | 20% de contraatacar **tras encajar un golpe** (`counter: 20`).                   |

**Activas (una vez por combate):**

| Habilidad    | Efecto                                      |
| ------------ | ------------------------------------------- |
| Trago Largo  | Cura 50% de la vida perdida (`heal: 50`).   |
| Seguidilla   | Ataca tres veces seguidas, cada ataque con su esquiva, su combo y su contra (`flurry: 3`). Se llamó Zurriagazo (id `zurriagazo`); hasta el motor 7, el siguiente golpe pegaba x2. |
| Zancadilla   | **Quita el turno al rival, lo desarma y le da una patada** (`disarm` + daño a puños + salto de turno). Ver §4.10. |

### 4.10 Desarme (Zancadilla)

_(Se llamó Desjarrete hasta el motor 8; su id sigue siendo `desjarrete`.)_

La habilidad **Zancadilla** (activa) hace tres cosas en un solo uso:
1. El rival pierde su próximo turno (se salta su acción en la cola de iniciativa).
2. El arma del rival cae y queda inutilizable (evento `disarm`).
3. El usuario le da una patada a las corvas (motor 8): un solo impacto, sin combo, con los números
   de los puños (daño, escalado de fuerza, precisión). El arma que lleve sigue en la mano y no se
   desgasta ni se rompe con la patada. **No se puede esquivar ni contraatacar** (con el rival trabado no
   hay hueco), pero sí parar. Hasta que se ajustó el contraataque por reflejos se esquivaba y se
   contestaba como cualquier golpe, y la maña quedaba bajo el 35% a nivel 3.

Hasta el motor 7 el golpe era con el arma en mano, con su combo y su rotura. En el log no cambia
nada: `skill`, `disarm` si el rival iba armado, `move` y un `attack` con `weapon: 'punos'`; el
cliente lo anima como patada (`attackPatada`) porque sigue al `skill` de la Zancadilla.

Ver el caso `'disarm'` de `useSkill` en `simulate.ts`.

---

## 5. Ritmo de la animación

El motor no debe conocer milisegundos. Cada evento lleva un campo `t` en unidades de intervalo, y el reproductor convierte a tiempo real con una constante única, `TIME_SCALE`, ajustable en un solo lugar.

Duraciones de referencia en el cliente:

| Acción                             | Duración |
| ---------------------------------- | -------- |
| Acercarse al rival                 | 300 ms   |
| Golpe (impacto en el frame medio)  | 400 ms   |
| Impacto adicional de un combo      | 250 ms   |
| Esquiva                            | 300 ms   |
| Bloqueo                            | 350 ms   |
| Contraataque                       | 450 ms   |
| Sacar o cambiar arma               | 400 ms   |
| Lanzar arma (vuelo incluido)       | 500 ms   |
| Retroceder a la posición de espera | 300 ms   |
| Muerte                             | 800 ms   |

Reglas de reproducción:

- Nunca se anima un acercamiento antes de un combo: los impactos encadenados ocurren en la misma posición, sin retroceder entre ellos.
- Un lanzamiento es solo el tiro: quien lanza no se mueve de su sitio. El objeto sale de la mano al soltarlo y llega al rival justo cuando lo encaja, lo para o lo esquiva; esquivado, pasa de largo. El arma de mano lanzada cae y se queda en el suelo hasta el final.
- Entre acciones de luchadores distintos siempre hay al menos 150 ms de respiro.
- Los números de daño flotan sobre el defensor 600 ms.
- Con velocidad x2 se escala `TIME_SCALE`, no cada duración por separado.

---

## 6. Criterios de aceptación

El script `pnpm balance` debe extenderse para medir y reportar todas las métricas de la sección 3, y fallar si alguna queda fuera de rango.

Tests nuevos en `packages/engine`:

- Un combo nunca supera 3 impactos.
- El daño de cada impacto adicional es menor que el del anterior.
- Ningún evento ocurre después del evento `end`.
- La suma de daño recibido por cada luchador coincide con la diferencia entre su vida inicial y final.
- Simulando 10.000 combates nivel 1: ninguna categoría de arma supera 60% de victorias, y ninguna baja de 40%.
- El orden de primer golpe se reparte cerca del 50/50 entre los dos lados a lo largo de muchas semillas.
- Las pasivas de disparo se arman/gastan correctamente (Cuero Curtido una vez, Resuello al cruzar umbral, Pies Ligeros tras esquiva, Brazo de Fragua en el primer ataque, Revire tras encajar).
- La Zancadilla quita turno, desarma y da una patada (a puños, un impacto) en la misma acción.

Test del cliente:

- Reproducir un combate con combos, lanzamiento de arma, desarme, contraataque (reflejos, Revire y arma larga) y muerte, y verificar que no queda ninguna animación sin mapear.

---

## 7. Cómo trabajar esto

1. Implementar primero 4.1, 4.3 y 4.4 (vida, intervalo, iniciativa), que cambian el ritmo base.
2. Correr el script de balance y anotar las métricas de la sección 3 **antes** de seguir.
3. Implementar 4.2 (combos) y volver a medir.
4. Ajustar las constantes de intervalo y daño hasta entrar en los rangos objetivo. Tocar una constante a la vez y volver a medir.
5. Al final, actualizar la sección 6 de `PLAN.md` con los valores definitivos.

Si un objetivo de la sección 3 resulta inalcanzable sin romper otro, reportarlo con los números medidos en vez de forzar el ajuste.