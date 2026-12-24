# Armas más relevantes: entrega, puntos, partida al azar y puños

Va dentro del motor 9 (`feat/motor-9`), sin desplegar todavía. Aprobado por Kevin el 2026-12-24.

## Por qué

Pelear siempre con la misma arma cansa, y las armas no deben ser una mala elección. Con el motor 9, a nivel 5 solo el
15 % tiene 2 o más armas, a nivel 10 el 98 % empieza con la misma que en la pelea anterior, y desde la tercera cada arma
gana un 43-48 % contra los 3 puntos.

## Reglas

1. **Nivel 1 a puños.** Nadie tiene arma. A nivel 2, solo quien la elija en su mejora.
2. **Arma garantizada a nivel 3 y a nivel 5**, aparte de la mejora y siempre de mano.
   - **Nivel 3, por sorpresa:** clase al azar entre rápida, media y larga que no tenga, y después el arma. Sin pesadas: a
     ese nivel quien recibe una gana el 56 %, y las demás el 47-49 %.
   - **Nivel 5, elige una de dos**, de dos clases distintas que no tenga; aquí sí entran las pesadas. Se elige antes que
     la mejora de siempre.
   - Lo decide el motor, con semilla del nombre y el nivel.
3. **Puntos por arma:** 1 con las dos primeras, 2 desde la tercera. Las entregadas cuentan.
4. **Peso al ofrecer armas** desde la tercera: 17 (era 10; el normal es 35).
5. **Partida por defecto: al azar** entre las que lleva. «La mejor» y un arma concreta se siguen pudiendo elegir.
6. **Puños:** combo de 12 a 22, mismo daño (6).
7. **Vida** (añadida al implementar): base 50 y 4 por nivel hasta el 10, porque las peleas de nivel 3 a 10 se quedaban en
   11-12 acciones.

## Peleones que ya existen, y bots

Al desplegar reciben, sin elegir, las entregas de los niveles que ya pasaron y el punto extra desde la tercera. Si tienen una mejora
pendiente, no se les entrega un arma que les estén ofreciendo.

## Pantalla de subida

A nivel 3 muestra primero el arma recibida; a nivel 5, primero la elección entre dos armas. Después, las dos opciones de
siempre.

## Caminos descartados

- Solo partida al azar: no ayuda a quien tiene una o ninguna.
- Efectos por clase (aturdir, pegar primero): para la tanda de armas nuevas.
- 2 puntos con todas las armas: quien solo sube puntos cae al 35 % a nivel 20.
- Quitar la rebaja del peso (35): sin entrega ni 2 puntos, quien coge siempre armas caía al 32 % a nivel 30.
- Subir el daño de los puños (7 u 8): acorta el nivel 1 a 12-14 acciones y los deja casi iguales a un arma.

## Por comprobar al implementar

- Escalón entre el nivel 2 y el 3: el de nivel 2 gana el 13 % (antes, el 25 %). Mirarlo con jugadores reales.
- Las arrojadizas ganan un 57-59 % contra los puntos a nivel 20 y las de mano un 42-49 %: para la tanda de armas nuevas.
