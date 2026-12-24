# Premios de la competencia: puntos, precio y cintas

**Por qué:** hoy quedar en el podio no deja nada, y ganarle al primero vale lo mismo que ganarle a cualquiera. Kevin quiere
que el cierre del día emocione, que convenga usar todas las peleas y atacar a los que van bien, y dejar la base para rachas
y logros.

**Lo que no puede pasar:** que el premio dé ventaja en combate, que solo exista para los peleones fuertes, o que haga falta
un párrafo para entender cómo se suma.

Lo marcado con (P) es propuesta de Claude que Kevin aún no ha visto o confirmado.

## Reglas

**Puntos**

- Una sola competencia por tramo. Los puntos de una pelea son su experiencia:

  | Rival | Ganar | Perder |
  | --- | --- | --- |
  | Un nivel menos | 2 | 1 |
  | Tu nivel | 3 | 2 |
  | Un nivel más | 4 | 2 |
  | Gigante (+2 o +3) | 5 | 2 |

- (P) El +1 por perder contra el rival del día también cuenta: así el número es el que se ve al acabar la pelea.
- Cuentan, como hoy, los 6 primeros ataques normales y el gratis. Los de reclutas, no. Defender no mueve a nadie.
- Vencido un rival, sus peleas siguientes de ese día dan 0 puntos y gastan cupo. (P) También si se pierden. Si aún no lo has
  vencido, cada derrota contra él suma.
- Orden: puntos; victorias; (P) menos derrotas; quien llegó antes a su puntuación; id. Sale el desempate por nivel de los
  rivales: ya está en los puntos.
- Sigue haciendo falta una victoria para tener puesto, y entran dos peleones por persona.

**Precio**

- Ganarle a alguien del podio de hoy, en ese momento, o del podio de ayer da +2. Si está en los dos, sigue siendo +2.
- El +2 es solo de la competencia: no es experiencia.
- Vale el podio de cualquiera de los dos tramos, si el nivel deja atacarlo.
- (P) El podio de hoy tiene precio cuando ya hay tres con puesto en ese tramo. Antes, quien ganara la primera pelea del día
  sería «el primero». Mientras tanto están los de ayer.
- Solo en ataques que cuentan. A los propios peleones ya no se les puede atacar.

**Premio**

- **Cinta** de oro, plata o bronce para los tres de cada tramo, durante todo el día siguiente. Es premio y señal de precio.
- **Podios** acumulados en la ficha: cuántos oros, platas y bronces.
- **«Bajó al primero»:** marca para quien le gana al 1.º de hoy de cualquier tramo, quede donde quede. (P) Se ve ese día en su
  fila y en el final del combate, y la ficha guarda cuántas veces lo hizo.
- Los de la cinta recibirán más ataques, y perder defendiendo corta la racha. Se acepta y se explica en la ayuda.

## Opciones consideradas

1. **Puntos = experiencia, +2 por el podio (elegida).** Cada pelea suma, aunque se pierda, y atacar al podio conviene.
   A cambio, se puede quedar arriba con menos victorias que otro.
2. **Victorias, y las del podio valen 2.** Más fácil de contar, pero perder no da nada y vuelve a premiar ir a lo seguro.
3. **Dos competencias, victorias y puntos.** Con 4-6 personas al día serían 12 puestos, y entre la mitad y dos tercios de los
   podios coincidirían. Con más gente, la de victorias podría ser un día especial.
4. **El precio aparte, como «Cazador del día», sin tocar la tabla.** No cambia quién gana, así que empuja menos.

### Lo que dice la simulación

Días de 20 peleones que juegan de una sentada, con las tasas de prod del 2026-12-21 y eligiendo siempre el ataque de más puntos.
Sin el mínimo de tres en el podio ni el +1 de la gratis. Son estimaciones para comparar reglas, no previsiones.

| | Victorias, hoy | Victorias, podio 2 | Exp. +1 | **Exp. +2** | Exp. +3 |
| --- | --- | --- | --- | --- | --- |
| Ataques al podio | 7 % | 32 % | 24 % | **38 %** | 44 % |
| Cambia el 1.º en el último cuarto | 22 % | 26 % | 22 % | **23 %** | 24 % |
| Podio, de los primeros / últimos en jugar | 16 / 14 % | 13 / 15 % | 16 / 14 % | **14 / 14 %** | 13 / 15 % |

- Con el podio de ayer además del de hoy, los ataques con precio suben del 37 al 56 %.
- Un peleón flojo llega al podio cerca del 1,5 % de los días y uno fuerte, del 30 %. Si se ataca como hoy, los puntos suben al flojo
  al 3,9 %; si todos optimizan, no. Por eso existe «Bajó al primero», que está al alcance de cualquiera.
- El cierre no mejora por la regla sola: lo que se gana es a quién conviene atacar.

## Pantallas

```
COMPETENCIA DE HOY                       cierra en 3 h
Ayer ganó Tila                          (cinta de oro)

        [ cajón con los tres de hoy ]

El tuyo · va 5.º, a 4 puntos del podio. Le quedan 3 ataques.   [Pelear]

 4  Ñato     17 puntos   4 ganadas
 5  Moncho   15 puntos   4 ganadas   Bajó al primero
```

- **Competencia y portada:** puntos como cifra principal y las ganadas al lado. (P) «Ayer ganó X», según el tramo que se mira;
  si nadie quedó en el podio, no sale.
- **Arena:** la cinta y «+2» en los rivales con precio. El «+2» solo sale si a tu peleón aún le cuenta. La cinta es de ayer y la
  medalla del puesto es de hoy: no se pueden confundir.
- **Recomendadas:** (P) la del puesto sigue siendo el más cercano por encima, pero antes van los que tienen precio, y se dice.
- **Final del combate:** «+2 por bajar a uno del podio» o «Bajaste al primero», separado de la experiencia.
- **Ficha:** cinta junto al nombre, podios y veces que bajó al primero. Sin nada que contar, no sale el bloque.
- **«Cómo se sube»:** cuatro líneas.
  - Cada ataque te da los mismos puntos que experiencia.
  - Ganarle a uno del podio de hoy o de ayer da 2 más.
  - Valen tus 6 primeras y la gratis. Vencido un rival, ya no te da más puntos ese día.
  - Entran tus dos mejores peleones. Los tres primeros llevan cinta mañana: todos irán a por ellos.
- La cinta lleva texto para el lector de pantalla («Cinta de oro: ganó ayer») y no se distingue solo por el color.

## Cómo se construye

- **Motor** (`tablas.ts`): puntos, orden, qué rival tiene precio y cuánto falta, como funciones puras con tests. Usa `xpPorPelea` y
  `xpExtraRivalDelDia`: si cambia la tabla de experiencia, cambian los puntos. No cambia el combate, así que `ENGINE_VERSION` no sube.
- **`faltan`** pasa a puntos: los del tercero menos los propios, más uno. Nulo si no se alcanzan ni con el máximo por ataque que quede
  (gigante con precio, 7). (P) Es un techo optimista: puede decir que llega cuando es muy difícil.
- **`Fight.precio`**, nulo, `primero`, `podio` o `ayer`: se decide dentro de la transacción de la pelea, antes de simular, y se guarda
  también si se pierde. Si coinciden, manda `primero`, luego `podio`. Recalcularlo al leer cambiaría puntos ya dados si se
  borra un peleón. Dos peleas simultáneas pueden ver la misma tabla: se acepta.
  - Las veces que bajó al primero son sus victorias atacando con `precio = 'primero'`.
- **`Podio`**: día, tramo, puesto, peleón y puntos, con día + tramo + puesto únicos. Si se borra un peleón, su puesto queda vacío.
- **`DiaCerrado`**: qué días están cerrados, también los que no tuvieron peleas.
  - El cierre se hace en la primera lectura o pelea tras la medianoche, sin tarea programada, y repetirlo o hacerlo a la vez no duplica.
  - Si pasan varios días sin visitas, los cierra todos. Empieza en el día del despliegue: no se inventan podios anteriores.
  - Las peleas consultan el podio de ayer, así que tienen que cerrar el día antes de decidir el precio.
- **API:** campos nuevos con valor por defecto en Zod; ninguno desaparece, por las pestañas abiertas con la web anterior.
- **Nada decide el servidor:** consulta, guarda y llama al motor.

## Entrega

1. **Podio guardado y su premio:** `Podio`, `DiaCerrado`, cintas, «Ayer ganó X» y podios en la ficha. Con las reglas de hoy.
2. **Puntos y precio:** tabla por puntos, +2, «Bajó al primero», arena, recomendadas, final del combate y ayuda.

Cada PR con su plan y su entrada en novedades. El segundo necesita el primero.

## Pruebas

- **Motor:** cada fila de la tabla de puntos; rival ya vencido; cupo de 6 más la gratis; empates; precio de hoy, de ayer y ambos;
  podio con menos de tres; `faltan` en el límite.
- **Servidor:** cierre a medianoche, repetido, simultáneo, con un día vacío y con varios días; el +2 no toca la experiencia.
- **e2e:** ganarle a uno con cinta, ver el +2 y la tabla. Capturas a 360 px y en escritorio, con `ux-reviewer`.

## Cómo sabremos si funciona

(P) A las dos semanas, en prod: qué parte de los ataques van a alguien con precio, cuántos peleones usan los 6 ataques, cuántas
personas distintas suben al podio y si las creaciones de peleones se disparan (gente probando nombres).

## Fuera

- Rachas de podio y otros logros: `Podio` y `Fight.precio` dejan los datos listos.
- Avisos push del podio, «aguantó 9 de 14 ataques», el bloque de defensa y la competencia por victorias en días especiales.
- Detectar cuentas que se regalan puntos. Con la gente de hoy se vería a simple vista.
