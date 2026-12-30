# La Defensora, el arma del campeón, y los premios de la competencia

**Por qué:** la cinta sola no basta para que alguien pelee por el podio. Aprobado por Kevin el 2026-12-29, en un PR aparte del
#199. El nombre, **Defensora**, lo puso Kevin el
mismo día. Lo marcado con (P) es propuesta de Claude sin confirmar.

**Lo que no puede pasar:** que el premio ayude a volver a ganar la competencia.

| Puesto de ayer | Premio de hoy |
| --- | --- |
| 1.º de cada tramo | arma del campeón, cinta de oro y una pelea extra |
| 2.º y 3.º | su cinta y una pelea extra |

## El arma

- Solo la lleva cuando lo atacan (1v1). Al atacar y en 2v2 pelea con lo suyo. En la competencia solo cuentan los ataques:
  no le suma puntos.
- Dura el día de juego siguiente, hasta la medianoche. La misma para los dos tramos.
- (P) Empieza con ella en la mano, se suma a sus armas y respeta cómo las usa. Puede perderla en la pelea como cualquier otra;
  en la siguiente la tiene de nuevo.
- (P) Es de las largas, que son las que mejor contraatacan: responde a quien ataca.
- Tan fuerte como una buena del catálogo. (P) Entre iguales, que quien defiende gane como mucho el 60 % desde el nivel 3.
  Kevin pidió después bajarla un poco: daño 8 en vez de 9. Medido con 8000 peleas por nivel: 56 % a nivel 3, 54 % a 5 y 8,
  56 % a 12, 59 % a 20. A nivel 1 y 2 se va al 68 y 65 %, porque ahí una primera arma vale muchísimo; no hay cifras que lo
  arreglen sin dejarla en nada arriba.
- No se ofrece al subir de nivel, no da puntos de estadística y no se guarda en `Brute.weapons`.
- Dibujo propio, de Kevin con ayuda (`docs/arte/plantilla-defensora.svg`). Hasta tenerlo va una silueta provisional y no se
  despliega.

## La pelea extra

- Una más al día, encima de las 6 y las de reclutas. Da experiencia y no cuenta para la competencia (`ATAQUES_DE_TABLA`).

## Dónde se ve

- **Arena y ficha del campeón:** el arma con su nombre y «Solo cuando lo atacan». Quien lo elige sabe a qué se enfrenta.
- **Competencia y «Cómo se juega»:** qué gana cada puesto.
- **«La competencia de ayer»:** qué ganaste, y los puntos de cada uno (hoy solo salen ganadas y perdidas).
- **Final de la pelea:** aviso cuando el ataque sumó 0 puntos.

## Enfoques considerados

1. **Solo al defender (elegido).** Es un premio de verdad y no se realimenta.
2. **También al atacar.** El campeón sumaría más puntos y repetiría.
3. **Solo el dibujo.** Es una skin, y Kevin no las quiere como premio.

## Cómo se construye

- **Motor:** el arma va en una lista aparte de `WEAPONS`, para que no se ofrezca; `getWeapon` busca en las dos. Una función pura
  devuelve la copia del peleón con el arma puesta. Sube `ENGINE_VERSION` y se anota en `docs/historia-motores.md`.
- **Servidor:** al crear la pelea, si el rival fue 1.º ayer (`podioDeAyer()`), se simula y se guarda esa copia. Las
  repeticiones no dependen de quién sea campeón después.
- **Tope diario:** `fightsPerDay` suma una si está en el podio de ayer.
- **`Resultado.puntos`**, nulo en los días ya cerrados.
- **Arte:** silueta propia en los tres renderers.

## Pruebas

- Motor: la copia lleva el arma y el original no cambia; nunca se ofrece al subir; balance de defender con ella y sin ella.
- Servidor: el 1.º de ayer la lleva al ser atacado, no al atacar, ni el 2.º, ni al día siguiente; la pelea extra no da puntos.
- e2e: atacar al campeón y ver el arma en la arena y en la pelea.

## Fuera

Que el arma pase a quien le gane al campeón, armas distintas por tramo o por semana, y premios del ranking.
