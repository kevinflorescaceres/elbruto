# Rankings por tramos, rachas de podio y defensa

**Por qué:** que ver los rankings sea entretenido y dé ganas de estar en uno. Hoy el global ordena por nivel
y victorias acumuladas, así que quien llega tarde no tiene opción, y el del día depende mucho de cuánto te
eligen como rival. Más adelante podría haber premios; aquí no.

**Lo que no puede pasar:** que se vuelva enciclopédico. Si para entender una tabla hace falta un párrafo, se
simplifica la regla.

Lo marcado con (P) es propuesta de Claude, no algo que Kevin haya pedido o aprobado antes de este documento.

## Tabla de ataque del día

- (P) Dos tablas por nivel: 1-8 y 9 o más. Iban a ser tres (1-4, 5-8 y 9+), pero falta gente: ver «Datos de prod».
- El tramo de un peleón es el del nivel con que hizo su primer ataque del día. Subir de nivel no lo cambia de tabla.
- Solo cuenta lo que hace atacando. Lo que le hacen otros no lo mueve, ni para arriba ni para abajo.
- Cuentan sus 6 primeros ataques normales y el gratis del rival del día. Los que dan los reclutas, no.
- (P) Ganarle dos veces al mismo rival en el día suma una sola victoria. La revancha tras perder sí suma.
  Sin esto bastaría con repetir seis veces al rival más fácil.
- Orden:
  1. Victorias.
  2. Nivel de los rivales vencidos. (P) Se mide como la suma de `nivel del rival − nivel propio`, para que dentro
     de un tramo el de más nivel no gane siempre los empates.
  3. Menos derrotas atacando.
  4. (P) Quien llegó antes a su última victoria; después, el slug, para que sea estable.
- Dos peleones por persona en cada tabla: los dos mejores. Los demás no ocupan puesto.
- Hace falta una victoria para salir. No salen bots; ganarles sí cuenta, como hoy. El 2v2 queda fuera.

## Rachas de podio

- Al cerrar el día se guardan los tres primeros de cada tramo.
- La racha son los días seguidos en un podio. Se corta el día que no se queda en uno, se juegue o no.
- (P) Es del peleón, no del tramo: si pasa del podio de 1-8 al de 9+, sigue.
- (P) La fila muestra la racha ya cerrada («4 días en el podio») desde 2 días. El día en curso no se suma hasta el cierre.
- (P) La ficha muestra la racha actual y la mejor.

## Defensa

Un bloque con dos listas de tres, sin tramos:

- **Los que nadie baja:** defensas ganadas seguidas desde la última derrota defendiendo. Sigue de un día a otro.
  Cada atacante suma una vez por racha. Quien la corta sale en «Para ver».
  - (P) Desde 3 seguidas, y solo si lo atacaron en los últimos 7 días. Si no, un peleón abandonado al que ya
    nadie alcanza por nivel se quedaría arriba para siempre.
  - «Bájalo» sale solo si el peleón elegido puede atacarlo; si no, «fuera de tu nivel».
- **Los más buscados hoy:** atacantes distintos en el día. (P) Desde 2. Es una curiosidad: sin racha ni premio.

## Pantallas

**Portada:** la tabla del tramo del peleón elegido en el selector, con cinco filas y la propia si no cabe.

```
NIVELES 1-8                     (?)  cierra en 3 h
 1  Tila       5 ganadas   4 días en el podio
 2  Rucio      4 ganadas
 3  Moncho     4 ganadas
 4  Ñato       3 ganadas
 5  Pancho     3 ganadas
 ---------------------------------------------
 8  El tuyo    2 ganadas   a 2 del podio
                                 Ver rankings
```

«A N del podio» solo sale si le quedan ataques que cuenten para lograrlo.

**`/ranking`:** (P) un solo filtro de tres: los dos tramos de hoy y «De siempre» (`?ver=`). Con dos filas de botones,
«Hoy / De siempre» y debajo los tramos, eran demasiados controles para llegar a una tabla.

```
[ Niveles 1-8 · vas 2.º ]  [ Nivel 9 o más · a 1 del podio ]  [ De siempre ]
 (tabla del tramo, diez filas)

LOS QUE NADIE BAJA              LOS MÁS BUSCADOS HOY
Ñato    9 seguidas  [Bájalo]    Rucio   lo atacaron 14
```

- Se abre en el tramo del último peleón visto. (P) Sin peleones, en el tramo con más participantes.
- (P) El bloque de defensa va solo aquí, para no alargar la portada.

**Ayuda «?»:** una ventana como «Tipos de pelea» de la arena:

- Cuentan las peleas que ganas atacando, una por rival.
- Valen tus 6 primeras y la gratis.
- Entran tus dos mejores peleones.
- Si un día no quedas en el podio, pierdes la racha.

## Cómo se construye

Opciones consideradas:

1. **Calcular la tabla al consultar y guardar solo los podios cerrados (elegida).** Aprovecha `Fight`, que ya guarda
   los niveles de cada pelea. Lee las peleas del día en cada visita, como ya hace `/api/hoy`.
2. **Guardar puntos y puestos al terminar cada pelea.** Lectura más barata, pero más estado que puede desfasarse y
   otra escritura en la transacción de la pelea. Se deja para cuando el tráfico lo pida.
3. **Calcular también las rachas desde `Fight`.** Sin tabla nueva, pero rehace días enteros en cada visita, y un
   cambio de reglas reescribiría podios pasados.

Piezas:

- **Motor:** tramos, orden, tope por persona y «cuánto falta para el podio», como funciones puras con tests. El
  servidor solo consulta y guarda.
- **`Podio`:** día, tramo, puesto y peleón, con día + tramo + puesto únicos. El cierre se hace en la primera
  consulta tras la medianoche, sin tarea programada: calcula los días sin cerrar y repetirlo no duplica nada.
  Un día sin peleas también tiene que quedar cerrado, para que corte las rachas.
- **Defensa:** contador y fecha de inicio de la racha en `Brute`, actualizados en la transacción de la pelea, que ya
  bloquea ambas filas. La migración los rellena con las peleas existentes.
- **API:** un endpoint nuevo para los rankings. `/api/hoy` conserva sus campos hasta el despliegue siguiente, porque
  las pestañas abiertas con la web anterior los validan.
- **Lo que ya usa la tabla del día** pasa a la nueva: el puesto de la tarjeta de la arena, la recomendada «Va N.º hoy»
  (que solo mira el tramo del peleón) y la tabla de la portada sin sesión.

## Entrega

1. Tramos y nuevas reglas de la tabla, en portada y `/ranking`, con su «?».
2. Rachas de podio.
3. Bloque de defensa.

Cada PR lleva su entrada en novedades.

## Datos de prod (2026-12-22, últimos 15 días)

Atacantes por día según el nivel de su primer ataque; entre paréntesis, personas distintas:

| Día | 1-4 | 5-8 | 9+ |
| --- | --- | --- | --- |
| 18 dic | 16 (5) | 20 (6) | 17 (5) |
| 19 dic | 8 (4) | 19 (6) | 10 (4) |
| 20 dic | 8 (4) | 17 (5) | 9 (4) |
| 21 dic | 6 (3) | 22 (5) | 18 (5) |
| 22 dic (casi completo) | 5 (2) | 15 (5) | 24 (5) |

- El tramo 1-4 se vacía: quedó bajo los ocho peleones que nos pusimos de mínimo. Por eso, dos tramos.
- El corte es una constante del motor. Hay que revisarlo cada pocas semanas: los peleones siguen subiendo (hoy, hasta 12).
- Hay muchos peleones y pocas personas. Con dos por persona, cinco personas dan como mucho diez puestos, y dos
  personas pueden llenar un podio. Se parte con dos, como se decidió, y se mira cuántos podios repiten dueño.

## Fuera

- Premios, ranking semanal y puntos según el rival.
- La página «Cómo se juega», en su propio PR.
- El tope de +3 por reclutas, que va en `feat/tope-reclutas`.
- Subir a tres peleones por persona: se decide viendo cuántos podios repiten dueño.
