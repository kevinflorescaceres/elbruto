# COMBATE.md — Ajuste del motor para acercarlo a la sensación del original

Documento para la fase de pulido. Complementa la sección 6 de `PLAN.md` y la reemplaza donde haya conflicto.

**Restricción previa (sección 11 de `PLAN.md`):** las fórmulas, curvas y números son mecánicas y se pueden replicar. Los **nombres** de armas, habilidades y mascotas siguen siendo originales de este proyecto. No copiar tablas de datos de repositorios con licencia GPL/AGPL: implementar a partir de las reglas descritas aquí.

---

## 1. Qué hace que el combate "se sienta" como el original

No son los números exactos, son cinco propiedades estructurales. Si faltan, el combate se siente distinto aunque las cifras coincidan.

1. **Golpes múltiples (combos).** Una acción de ataque puede producir 2 o 3 impactos seguidos. Es lo que hace que las armas rápidas se vean rápidas. Depende de la velocidad (Ritmo) y del arma.
2. **Turnos consecutivos.** No hay alternancia estricta. Con velocidad alta y arma de intervalo bajo, un luchador ataca varias veces antes de que el rival responda.
3. **El arma se pierde.** Las armas se lanzan, se descartan al cambiar y se pueden desarmar. El luchador vuelve a puños o saca otra. Esto crea variación dentro del mismo combate.
4. **Fallar es frecuente.** Esquivar, bloquear y contraatacar ocurren seguido. Un combate sin fallos se ve plano.
5. **Ritmo espacial.** Los luchadores se acercan para golpear y retroceden después. La pausa entre acciones es parte del ritmo.

---

## 2. Datos verificados del juego original

Estos valores están documentados públicamente y conviene respetarlos tal cual.

### Vida

- **Vida base: 50.**
- En este proyecto la base es 50, cada punto de resistencia (endurance) da +5 a nivel 1 y algo más al subir, y cada nivel unos +4, que también crecen (ver §4.1).
- La resistencia que dejan los bichos no baja de 0. La vida mínima posible de un luchador es 54.
- En la práctica un luchador nivel 1 tiene alrededor de **69 de vida** (base 50 + 3 puntos de resistencia + 4 del nivel).

### Estadísticas iniciales

- Cuatro estadísticas: resistencia, fuerza, agilidad y velocidad.
- Promedio **~3 puntos por estadística** en nivel 1, repartidos al azar.

### Qué controla cada estadística

- **Fuerza:** daño de casi todos los ataques.
- **Agilidad (Reflejos):** esquivar y acertar, contada contra la del rival. Además, es la estadística principal del daño de las armas arrojadizas (la fuerza influye menos).
- **Velocidad (Ritmo):** el intervalo entre acciones y la **probabilidad de combo**: pegar más veces, más a menudo y seguidas. Más velocidad significa más probabilidad de volver a atacar inmediatamente después de atacar.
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

Combate entre dos luchadores del mismo nivel, sin mascotas:

| Métrica                                            | Objetivo         |
| -------------------------------------------------- | ---------------- |
| Acciones y golpes para tumbar                      | según el nivel, abajo |
| Combates que llegan al tope de turnos              | < 0.5%           |
| Acciones con combo (2+ impactos)                   | 10% a 25%        |
| Ataques que no conectan (esquiva o bloqueo)        | 20% a 35%        |
| Racha máxima de un luchador sin que el rival actúe | 2 a 4 acciones   |

**La pelea se alarga con el nivel** (motor 9): corta hasta el 10 y desde ahí cada vez más larga, para que se necesiten
varias armas. Hasta el motor 8 se pedía lo contrario. Una acción dura unos 2 s de animación. Golpes para tumbar es la
vida entre el daño medio de un impacto; los impactos totales son el doble (`duracionObjetivo` en `sensacion.ts`).

| Desde el nivel | Acciones | Golpes para tumbar |
| -------------- | -------- | ------------------ |
| 1              | 14 a 20  | 6 a 13             |
| 15             | 15 a 23  | 8 a 14             |
| 20             | 17 a 26  | 9 a 16             |
| 30             | 20 a 31  | 11 a 18            |
| 50             | 26 a 40  | 13 a 23            |
| 100            | 35 a 55  | 16 a 27            |

---

## 4. Implementación actual en el motor (ENGINE_VERSION 11)

> **Nota:** aquí solo van las reglas vigentes. Qué cambió en cada motor, por qué y con qué medidas está en `docs/historia-motores.md`; cómo se mide el balance, en `.claude/rules/combate.md`.

### 4.1 Vida

```
maxHp = floor(50 + endurance * (7.5 - 25 / (level + 9)) + level * (4 + 0.03 * level))
```

Cada punto de resistencia da 5 de vida a nivel 1, 6,2 al 10, 6,6 al 20 y 7,1 al 50.

Ver `maxHpFor` en `packages/engine/src/brute.ts`.

### 4.2 Combos

Tras un impacto exitoso, tirar de nuevo:

```
entre peleones:       comboChance = weapon.comboRate + 9 + (attacker.speed - defender.speed) * 3   // en porcentaje
con un bicho en juego: comboChance = weapon.comboRate + attacker.speed * 3
comboChance = clamp(comboChance, 0, 45)
```

Cada estadística tiene un papel: Reflejos es que no te toquen y acertar; Ritmo, pegar más veces y que no te lo hagan a ti. A ritmos iguales manda el arma, a cualquier nivel. Ver `comboDe` en `simulate.ts`; los bichos, en §4.8. Resuello sube la velocidad en pleno combate, y con ella el combo.

- Máximo 3 impactos por acción.
- Cada impacto adicional hace **70% del daño** del anterior.
- Cada impacto adicional se tira de nuevo contra la misma probabilidad.
- Cada impacto genera su propio evento `hit` + `damage`, para que el cliente pueda animar la secuencia.
- **Un lanzamiento no encadena**: sea arrojadiza o un arma de mano lanzada, es un solo impacto.
- `comboRate` es el **extra del arma** sobre lo que da la velocidad, no un interruptor: con 0 se encadena igual por velocidad. Por eso lo de no encadenar al lanzar va aparte.
- `comboRate` por categoría (valores actuales en `catalog.ts`):
  - rápida: 16–19 (chaira 19, puntilla 16)
  - media: 8–12 (jifero 12, hachuela 9, porra 8)
  - larga: 4–7 (verduguillo 7, vara 6, chuzo 4)
  - pesada: 0
  - arrojadiza: 0
  - puños: 22, para que el nivel 1 sea a combos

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

Al comenzar el combate, el tiempo inicial de cada luchador se sortea con el PRNG en un rango pequeño en vez de empezar ambos en 0, para que el primer golpe no sea siempre del mismo lado. Ver «Iniciativa inicial» en `simulate.ts`.

### 4.5 Daño

```
base    = weapon.damage + strength * weapon.strengthScale / 100     # sin floor
variado = floor(base * rand(80, 120) / 100)
final   = max(1, round(variado * (100 - defender.armor) / 100))   # en cada impacto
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

> **Nota:** Puños vale 6 (no 3) porque el nivel 1 empieza sin arma.

### 4.6 Defensa

Resolver en este orden y registrar el evento correspondiente:

1. **Esquiva:** entre peleones, `clamp(26 + (defender.agility - attacker.agility) * 2.5 - weapon.accuracyBonus, 5, 36)` por ciento (el azar tira enteros, así que el medio punto se pierde); si ataca o defiende un bicho, `clamp(17 + defender.agility * 3 - weapon.accuracyBonus, 5, 36)`. Ver `dodgeChance` en `simulate.ts`.
2. **Bloqueo:** la pasiva **Mano Zurda** da `block: 12%`, y entre peleones se suma la **fuerza**: `clamp(defender.strength - attacker.strength, 0, 10)` (`bloqueoPorFuerza`), así que solo para por fuerza quien tiene más que su atacante. Es flojo a propósito. Con bichos, solo Mano Zurda.
3. **Contraataque tras esquivar:** suma tres partes. Entre peleones, los **reflejos**: `clamp(5 + (defender.agility - attacker.agility) * 2, 0, 20)` (`contraPorReflejos` en `simulate.ts`), así que con reflejos iguales es un 5% y quien tiene 3 o más puntos menos no contesta por reflejos. Un **arma larga** en la mano añade 25 (`COUNTER_LARGA`), y **Revire** su 20. Con bichos solo cuentan el arma larga y Revire.
4. **Contraataque — Revire (pasiva):** también tras **encajar un golpe**, con su 20% (sin reflejos ni arma larga, que necesitan el hueco de la esquiva).
5. Un contraataque no admite otro de vuelta y es un golpe normal (con su combo). Con una **arrojadiza** en la mano se **lanza** al que atacaba, como cualquier ataque con ella. Evento `counter` y después el `attack` (o `throwWeapon` y `attack`). Ver `contestar` en `simulate.ts`.

### 4.7 Gestión de armas

Verificar que estén los cuatro casos y que cada uno emita su evento:

- **Arma de partida** (`manejo.partida`): una al azar (por defecto), la mejor contra ese rival o una concreta; si ya no se lleva, la mejor. Los puños solo cuentan como arma si su dueño los activa (`manejo.punos`).
- **La Defensora** (`ARMA_CAMPEON`): la lleva el primero de la competencia de ayer, solo cuando lo atacan en 1v1. Va aparte de `WEAPONS` (ni se ofrece ni da puntos) y la pone `conArmaDeCampeon` en su copia, como arma de partida; lo demás sigue como lo tenga su dueño.
- **Rotar** con un arma en la mano (`manejo.rotacion`): peso 0 («No la suelta»), 14 («A veces», por defecto) o 30 («Cambia mucho») frente a 60 de atacar. Se sortea entre las otras según `weaponScore`. Las **largas y pesadas caen al suelo** siempre y se pierden (`weaponLost` con `reason: 'soltada'`); las demás se guardan con los tiros que les queden.
- **El primer turno es para el arma con la que empieza:** en él no se rota ni se lanza un arma de mano. Una arrojadiza sí se lanza (es su forma de atacar), y quien ya perdió la suya antes de ese turno puede sacar otra.
- **Sacar un arma no gasta el turno**: se saca (`drawWeapon`) y se ataca con ella, y ese ataque pega ×1,3 por sorpresa (`SORPRESA`).
- **Lanzar** el arma de mano: `throwWeight` es su peso en el sorteo de cada turno (tabla de abajo). Solo si queda otra arma y nunca con «No la suelta». Pega ×1,25, sin acercarse y sin combo, y se queda en el suelo el resto del combate: no se rompe ni se recoge. Evento `throwWeapon`.
- **La mejor arma** (partida «la mejor» y reponer tras quedarse sin arma): la de más daño esperado por unidad de tiempo contra ese rival (`weaponScore`). Cuenta igual que el golpe: el aporte de agilidad en las arrojadizas, el combo esperado (ninguno en las arrojadizas) y la armadura del rival en cada impacto, salvo con las pesadas.
- Ser desarmado por el rival: el arma cae y queda inutilizable. Evento `disarm`.
- Sin arma en mano se pelea a puños, siempre disponibles.
- **Arrojadizas con stock:** cada una trae `stock` tiros por combate. Con stock 1 (Botija, Garrafa) revienta contra el rival al lanzarse, acierte o no; con más (Camote 3, Cuchillos 5) se agota al gastar el último. En los dos casos se pierde el resto del combate. Evento `weaponLost` con `reason: 'rota'` (stock 1) o `'agotada'`.
- **Rotura:** cada arma de mano tiene `breakChance` (0–100), que se tira en **cada impacto que conecta**; un bloqueo cuenta como impacto y una esquiva no. Si se rompe a mitad de combo, el combo se corta ahí. Evento `weaponLost` con `reason: 'rota'`. Si el golpe tumba al rival, no se tira.

  | Arma | breakChance | throwWeight |
  | --- | --- | --- |
  | Puños, bichos | 0 | 0 |
  | Afilador (`chaira`) | 8 | 7 |
  | Puntilla | 9 | 13 |
  | Estoque (`jifero`) | 12 | 7 |
  | Porra de Corchete | 14 | 10 |
  | Hachuela | 12 | 20 |
  | Pica (`verduguillo`) | 12 | 16 |
  | Chuzo | 16 | 16 |
  | Vara de Fresno | 8 | 4 |
  | Banqueta de Taberna | 28 | 18 |
  | Tranca de Portón | 19 | 6 |

- Quien se queda sin arma y lleva otras saca la mejor en su siguiente acción con peso 60, elija la rotación que elija.
- **Armas garantizadas** (`armasQueTocan`), de mano, de una clase que no tenga y aparte de la mejora: a **nivel 3** una por sorpresa, sin pesadas (`armaSorpresa`); a **nivel 5** elige una de dos, con pesadas (`armasAElegir`). Salen del nombre y el nivel.
- **Cada arma trae puntos** de estadística al recibirla (`puntosDeArma`): 1 las dos primeras y 2 desde la tercera. Van juntos a la estadística que elija su dueño, sea cual sea el arma.

### 4.8 Mascotas

Al obtener una mascota, el luchador **pierde resistencia** (y por lo tanto vida): el coste está en `enduranceCost` de cada mascota (`catalog.ts`):

| Mascota | HP  | Daño | Precisión | Agilidad | Velocidad | **EnduranceCost** |
| ------- | --- | ---- | --------- | -------- | --------- | ----------------- |
| Chucho  | 26  | 5    | 6         | 5        | 7         | **2**             |
| Mastín  | 46  | 9    | 2         | 2        | 3         | **3**             |
| Jabalí  | 72  | 17   | -2        | 0        | 0         | **6**             |

Mínimo 0. La vida base de 40 no se ve afectada, solo la parte que viene de la resistencia.

Los bichos tienen velocidad, como un peleón: muerden con un intervalo común de 130 (`MORDISCO_INTERVALO`) que su velocidad acelera, y encadenan con ella.

### 4.9 Habilidades (pasivas de disparo)

Se tienen todas las que salgan, pero solo van prendidas 3 (4 desde el nivel 25, 5 desde el 50): el dueño elige cuáles (`manasActivas`).

Las pasivas no son bonus estáticos sino **disparos condicionales** que se arman/gastan durante el combate. Ver `simulate.ts` y `catalog.ts`:

| Habilidad         | Tipo    | Efecto (resumen)                                                                 |
| ----------------- | ------- | -------------------------------------------------------------------------------- |
| **Cuero Curtido** | pasiva  | Una vez por combate, el golpe que la tumbaría la deja con 1 de vida (`lastStand`). |
| **Callo Viejo**   | pasiva  | **Cada impacto** que recibe hace un 12% menos de daño (`armor: 12`). |
| **Pies Ligeros**  | pasiva  | Tras esquivar, el siguiente ataque no se esquiva y suma +15 al combo (`afterDodge`). |
| **Brazo de Fragua** | pasiva | Su primer ataque pega x2,5, y si lo esquivan o lo paran se pierde (`firstBlow: 2.5`). |
| **Resuello**      | pasiva  | Al bajar del 30% de vida, suma +8 de velocidad el resto del combate (`secondWind`). |
| **Mano Zurda**    | pasiva  | 12% de bloquear un impacto (`block: 12`).                                        |
| **Revire**        | pasiva  | 20% de contraatacar **tras encajar un golpe** (`counter: 20`).                   |

**Activas (una vez por combate):**

| Habilidad    | Efecto                                      |
| ------------ | ------------------------------------------- |
| Trago Largo  | Cura 40% de la vida máxima (`heal: 40`).   |
| Seguidilla   | Ataca tres veces seguidas, cada ataque con su esquiva, su combo y su contra (`flurry: 3`). Su id es `zurriagazo`. |
| Zancadilla   | **Quita el turno al rival, lo desarma y le da una patada** (`disarm` + daño a puños ×2 + salto de turno). Ver §4.10. |

### 4.10 Desarme (Zancadilla)

La habilidad **Zancadilla** (activa, id `desjarrete`) hace tres cosas en un solo uso:
1. El rival pierde su próximo turno (se salta su acción en la cola de iniciativa).
2. El arma del rival cae y queda inutilizable (evento `disarm`).
3. El usuario le da una patada a las corvas: un solo impacto, sin combo, con los números
   de los puños (escalado de fuerza, precisión) y el **doble** de daño. El arma que lleve sigue en la mano y no se
   desgasta ni se rompe con la patada. **No se puede esquivar ni contraatacar** (con el rival trabado no
   hay hueco), pero sí parar.

En el log: `skill`, `disarm` si el rival iba armado, `move` y un `attack` con `weapon: 'punos'`; el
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