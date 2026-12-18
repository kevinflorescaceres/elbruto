# ARTE-Y-TOKENS.md — variedad de peleones y tokens de interfaz

Responde a las preguntas abiertas de `docs/CONTEXTO-DISENO.md` y fija lo acordado. Manda sobre
`plan.md` §11 solo en lo que aquí se detalle; las restricciones de contenido original siguen
intactas.

---

## Parte 1 — Más variedad de peleones

### Cómo leer las reglas

Cada regla de dibujo (§1.4 a §1.6) lleva delante una etiqueta:

- **[Fijo]**: no depende del gusto ni de cómo esté dibujado hoy. Son las promesas al jugador (su peleón no
  cambia de cara), lo que se tiene que ver (las cejas, las bocas, lo que distingue a uno de otro), el trato
  igual a todas las pieles y lo que el código da por hecho (el puño donde montan las armas, la silueta primero). Cambiar
  una es una decisión aparte y se habla antes.
- **[Hoy]**: la solución que se eligió, con su motivo. Se cambia si hay otra mejor: se mira en las hojas de
  contacto y basta. Si al hacerlo se rompe un test pero ninguna regla fija, se corrige el test.
- **[Probado]**: se intentó y no funcionó **con el dibujo de entonces**. No es una prohibición, es para no
  repetirlo igual: si cambia lo que lo hizo fallar (el grosor del contorno, el tamaño de la pieza), se puede
  volver a probar.

Lo que no lleva etiqueta es contexto o historia. Son fijos además el contenido original (`plan.md` §11), la
semilla por campo (§1.3) y «Cuidado con esto», al final. Las variantes y su reparto (§1.2) son de hoy. La
parte 2 no se etiqueta: es interfaz, y su sistema está en `apps/web/DESIGN.md`.

El problema medido: de 17.280 apariencias que genera el motor, solo 3.840 se pueden dibujar.
Cinco de cada seis peleones son el clon visual de otro.

### 1.1 Primero, cerrar el hueco que ya existía

Hecho. Antes de añadir nada nuevo se dibujaron las piezas que faltaban para los rangos de
entonces:

| Constante                 | Antes | Ahora | Qué se añadió                                   |
| ------------------------- | ----- | ----- | ----------------------------------------------- |
| `TORSOS` / `COMPLEXIONES` | 2     | **3** | una complexión intermedia entre enjuto y recio  |
| `CABEZAS`                 | 2     | **4** | una alargada y una ancha de pómulos altos       |
| `PELOS`                   | 4     | **6** | entradas con coleta, y calva con corona de pelo |

Con eso solo, las 17.280 apariencias pasaron a ser todas distintas, sin tocar el motor, sin
migrar nada y sin afectar a los peleones ya creados. Las rutas actuales, en §1.6.

### 1.2 Campos nuevos de `Appearance`

Hechos (`packages/engine/src/types.ts`), opcionales para no tocar a los ya creados (§1.3).
Cuatro campos, todos en la cara, que es donde se mira:

| Campo   | Rango | Variantes | Notas                                                                        |
| ------- | ----- | --------- | ---------------------------------------------------------------------------- |
| `brow`  | 0–3   | 4 cejas   | recta, caída, arqueada, partida por cicatriz                                 |
| `mouth` | 0–3   | 4 bocas   | la actual, torcida, apretada, mellada                                        |
| `beard` | 0–5   | 6         | sin barba, perilla, bigote, patillas, barba corta, barba cerrada             |
| `mark`  | 0–5   | 6         | nada, nada, nada, chirlo en la mejilla, parche en el ojo, diadema de tela |
| `outfit` | 0–5  | 6         | jubón, chaleco, tirantes, mandil, blusón, remiendos (§1.6, Atuendos)          |

`mark` lleva tres valores vacíos a propósito: la mitad de los peleones no debe tener marca, o
deja de ser una marca.

Resultado: 17.280 × 4 × 4 × 6 × 6 = **9.953.280 apariencias**, todas dibujables.

### 1.3 Cómo derivarlas sin romper a nadie — importante

El contexto señala que el orden de consumo del PRNG es frágil: meter una tirada antes de
`rollAppearance` cambia la cara de todos. Con campos nuevos ese problema se repite en cada
ampliación futura.

**Solución: que cada campo tenga su propia semilla, independiente del orden.**

```
fieldSeed(slug, campo) = hashString(slug + ':' + campo)
appearance.beard = mulberry32(fieldSeed(slug, 'beard'))() escalado al rango
```

Ventajas concretas:

- Añadir un campo mañana no toca ningún campo existente. Nunca más.
- Los peleones ya creados obtienen sus campos nuevos **calculados desde su propio slug**, no un
  valor por defecto: quedan con cara coherente, no todos con la misma barba.
- No hace falta backfill: `lookFrom()` calcula el campo si falta en el JSON guardado. Se
  persiste la próxima vez que se escriba el peleón.
- `rollAppearance` se reescribe con este esquema **manteniendo los valores actuales de
  `body`, `head`, `hair`, `skinColor`, `hairColor` y `clothColor`**, o los peleones existentes
  cambian de cara. Verificarlo con un test que fije la apariencia de una lista de nombres
  conocidos y falle si alguna cambia.

### 1.4 Reglas de dibujo

- **[Fijo]** Las piezas de cara (`brow`, `mouth`, `beard`, `mark`) son formas dentro de la lista de
  `head`. El orden de pintado está en §1.6 y lo aplica `montarCabeza` en `parts.ts`.
- **[Fijo]** Cada marca dice en qué capa va: lo que está **en la piel** (el chirlo) se pinta antes que el
  pelo, y lo que se **lleva puesto** (parche, diadema), después de los ojos.
- **[Fijo]** **Colisiones:** ninguna barba puede solaparse con la boca mellada de forma que la tape. Si
  ocurre en alguna combinación, ajustar la ruta de la barba, no excluir la combinación: excluir
  rompe el reparto uniforme.
- **[Fijo]** **Nada tapa las cejas.** El test de las cejas mide, de frente y en guardia, qué parte de cada
  ceja cae sobre la tinta del pelo o de lo puesto, y falla por encima del 30 %.
- **[Fijo]** **Ninguna boca pasa de la barbilla.** Las abiertas (risa, quejido, esfuerzo, mellada) bajan más
  que algunas mandíbulas, y al girar la cabeza la boca se corre hacia donde la barbilla sube. `encajarBoca`
  mide cada boca contra el borde de dentro de su cabeza (el contorno menos medio trazo y una holgura),
  ya corrida por el giro, y si no cabe la encoge desde arriba: en alto lo justo, a lo ancho menos.
  Mide con números punto a punto y solo comprueba las rutas al final, que es lo que costaba.
  Donde cabe no cambia. Se calcula una vez por cabeza, giro y boca. Una boca nueva no pide nada más:
  el test de la barbilla la recorre en las cuatro cabezas y los giros.
- **[Fijo]** Las rutas de cara sí pueden llevar arcos: `scalePath` solo se aplica a armas.
- **[Fijo]** Cada pieza nueva se revisa en la hoja de contacto (`pnpm --filter @camorra/web art`) antes de
  darla por buena.
- **[Hoy]** **Las cuatro cabezas comparten la calota.** Solo cambian de la sien para abajo; cualquier
  pelo o sombrero se dibuja una vez contra la calota común y encaja en las cuatro.
- **[Hoy]** `beard` usa el tinte `pelo`, así queda del mismo color que la cabeza sin trabajo extra.
- **[Hoy]** `mark`: el chirlo es una línea `oscuro`; el parche, `oscuro`; la diadema, `trapo`.
- **[Hoy]** Cómo se deja sitio a las cejas. Entre ellas y la coronilla hay unas 7 unidades: ahí no cabe una
  venda con su trazo (estrecha, el contorno se come la tela), así que la marca 5 es una diadema sobre el
  pelo. Los flequillos acaban por encima de las cejas de luchadora, que van 1,5 más altas, y la ceja
  enarcada de la socarrona es baja y corta para no fundirse con el nacimiento del pelo en guardia. La V del
  esfuerzo sí roza el pelo: es un ceño.
- **[Hoy]** **El bigote tapa la boca abierta.** En los gestos de boca abierta el bigote se pinta encima, como
  uno de verdad: debajo, la boca lo partía en dos. Al mellado con bigote no se le ve el hueco de los dientes.
- **[Hoy]** **Mellada**: en reposo la boca va cerrada (la sonrisa); la mellada, sonrisa torcida abierta con el
  hueco de un diente a un lado (en medio parecen paletas separadas), es su media sonrisa (socarrona). El
  hueco sale también en la risa, el quejido y el esfuerzo (`mellar`): al mellado se le reconoce en
  cualquier gesto con dientes. Igual en luchadoras.
- **[Hoy]** **Contorno de las bocas con dientes, más fino**: 1,8 la mellada y 1,5 la mueca del esfuerzo. Con el
  de los rasgos (2,4) se comía los dientes y el hueco.
- **[Hoy]** **Brillo en la pupila.** Los ojos abiertos (`OJOS`, y los medio cerrados de la socarrona) llevan un
  punto `trapo` del mismo lado en los dos ojos, igual en todas las pieles (esto último es fijo, §1.5). Es lo
  que deja ver los ojos en la piel más oscura, donde la tinta se queda en 3,8:1. Se revisa en la hoja
  `pieles.svg`.

### 1.5 Lo que NO se hace

- **[Fijo]** **La apariencia no cambia con el nivel.** Las cicatrices tras muchas derrotas son una regla de
  juego, no arte, y no entran ahora. `Appearance` sigue congelada al crear.
- **[Fijo]** **Nunca luz alrededor de un rasgo, ni un tratamiento solo para unas pieles.** Se probó un halo
  claro bajo ojos, cejas, nariz y boca en las pieles oscuras y se descartó: el aro claro en la boca
  es el rasgo de la caricatura racista, y tratar aparte unas pieles las marca como distintas. Si un
  rasgo no se lee, se cambia su forma (más grueso, más marcado) en todas las pieles por igual. El motivo
  no es el dibujo de hoy, así que tampoco vale con otro.
- **[Fijo]** Un tono de piel no es una nacionalidad, y no hay «piel amarilla»: la de Asia oriental y del
  sudeste va de clara a media con subtono dorado u oliva.
- **[Hoy]** No se añaden accesorios que dependan del equipo (llevar sombrero por tener un arma, etc.).
- **[Hoy]** **La quinta piel (`#6f4529`, `skinColor` 4) está retirada** hasta que el dibujo cambie de una forma
  que deje leerla. Sobre ella la tinta se queda en 2:1 (ni el negro puro pasa de 2,5:1): cejas y boca
  se pierden, y donde se cruzan antebrazos y puños el contorno desaparece y queda una mancha. Quien la
  tiene se pinta con la cuarta (`PIELES_RETIRADAS` en `parts.ts`); el motor la sigue sorteando y la apariencia
  guardada no cambia, así que al volver a la paleta la recuperan todos. Mientras, el juego no tiene
  piel oscura de verdad: es una deuda, no una decisión de diseño.
- **[Probado]** Para recuperarla, siempre igual en todas las pieles y sin éxito: trazos de cejas y boca más
  gruesos, cejas en cuña y sonrisa rellena (quitaba personalidad), bocas más anchas, con comisuras o con
  sombra debajo, un brillo de volumen en antebrazos y puños, vendas en los puños, contorno más fino en la
  piel (pierde el trazo grueso que define a los peleones) y pieles más cálidas y saturadas.
- **[Hoy]** **Nueve pieles** (`skinColor` 0-8 desde el 2026-12-06; eran cinco). Las cuatro nuevas (5-8) aportan
  subtonos que no había, todas con más de 5,5:1 contra la tinta y a ΔE 9 o más de su vecina: rosado
  frío muy claro (`#f7ded3`), dorado claro (`#ecc99a`), dorado medio (`#c99f68`) y oliva
  (`#b9956a`). Ampliar el rango de `randInt` no mueve el PRNG secuencial (gasta un número sea cual sea),
  así que solo cambia la piel de los nombres aún no creados; el test de caras conocidas se rehízo solo en
  `skinColor`.
- **[Hoy]** **La cuarta piel se aclaró** de `#9c6440` a `#a66e48` (de 3,35:1 a 3,84:1 contra la tinta), con el
  mismo matiz. Cambió el tono de todos los que la tienen (y de los de la quinta, que se pintan con ella).
- **[Probado]** Aclararla más deja de ser otra piel: a 4,5:1 (`#b37950`) queda a ΔE 6,7 de la tercera, y
  entre tonos vecinos de la paleta hay unos 15.

### 1.6 Geometría del peleón

**Las rutas viven en `apps/web/src/art/parts.ts`, y solo ahí.** Esta sección copiaba las rutas
originales del lienzo de diseño. Se rehicieron el 2026-11-24 (cuerpo con hombros y complexiones
que se distinguen, cabeza sobre una calota común) y la copia dejó de servir. Aquí quedan las
medidas y las reglas que no se ven leyendo una ruta suelta.

**[Fijo]** Cada parte del rig usa sus propias coordenadas: origen en su articulación y la altura crece
hacia −y. No son coordenadas absolutas del peleón.

**[Hoy]** **Dos tintes** en la unión `Tinte`:

```ts
cuero: '#5b3a22',   // botas, correas
trapo: '#d8c9a8',   // vendas, los dientes de las bocas abiertas
```

**[Fijo]** **Un campo de color**, `clothColor2` (rango 0–7, misma paleta `ropa`), para la faja.
Regla: si coincide con `clothColor`, se toma el siguiente de la lista. Sin esto la faja
desaparece dentro del jubón.

#### Cuerpo

- **[Fijo]** `Look` trae su propio `rig` y los renderers lo leen a él, no el `RIG` base: los hombros
  dependen de la complexión.
- **[Fijo]** El **puño** va centrado en (0, −1) de la mano, donde montan las armas.
- **[Hoy]** **Complexiones** (`body`, 3 valores, `COMPLEXIONES`): enjuto, recio y medio. Cambian los
  hombros y la cintura, no un par de unidades. El recio lleva barriga sobre la faja.
- **[Hoy]** **Hombros por complexión**: los brazos cuelgan a 13, 20 o 17 unidades del centro.
- **[Hoy]** **Faja** a la medida de la cintura de cada complexión, algo más ancha que el torso.
  **Escote** en pico, en `piel`.
- **[Hoy]** **Brazo**: manga hasta el codo, en una sola pieza. **Antebrazo**: grueso arriba y fino en la
  muñeca. **Puño**: un mazo cuadrado con la raya de los nudillos, en las dos manos.
- **[Hoy]** **Piernas** abiertas 2,5 unidades en el tobillo, con el pantalón algo holgado en la rodilla.
  **Botas** con vuelta en la caña y suela, cada una apuntando hacia su lado (el peleón es
  frontal).

#### Cabeza

Origen en la base del cuello; el borde de arriba del torso cae en y = −3.

- **[Fijo]** **Pelos** (`hair`, 6 valores), en tres capas (`Peinado`): `detras` (se pinta antes que el
  cráneo: melena, coleta), `encima` (sobre la calota) y `bajoSombrero` (lo que asoma bajo un
  ala).
- **[Hoy]** **Calota común**: semicúpula de anchura ±17 en y = −26, con la cima en y = −42. Todos los
  pelos se dibujan contra ella.
- **[Hoy]** **Cuatro mandíbulas** (`head`) bajo la calota: redonda, cuadrada, alargada (barbilla en
  y = −3) y de pómulos.
- **[Hoy]** **Cuello** corto y ancho, sin trazo abajo para que entre en el escote. **Orejas** detrás del
  cráneo.
- **[Hoy]** **Rasgos**: cejas en y = −28,5, ojos en (±7, −24), nariz (una línea) en −18,5 y boca en −13.
- **[Hoy]** **Barbas**: las que tapan la mandíbula (corta y cerrada) son algo más anchas que la más ancha
  de las cuatro, para cubrirlas todas. Las patillas van sin contorno y por dentro del borde de la cara.
- **[Hoy]** **La cresta llega a y = −55** de la cabeza, −125 del peleón. **El `viewBox` del retrato debe
  llegar a −128**: `viewBox="-58 -128 116 136"`.
- **[Probado]** Las patillas con trazo propio se leían como auriculares.

#### Luchadoras

`Appearance.gender` (`'female'`) cambia cuerpo y cabeza; ausente es hombre. Las rutas viven en
`parts.ts` (`TORSOS_MUJER`, `PELOS_MUJER`, `PESTANAS`, `CLARO_DEL_OJO_MUJER`), como todas las demás.
Cabezas, bocas, marcas, brazos, piernas y paleta son las mismas.

- **[Hoy]** **Torsos**: uno por complexión, con cintura y cadera marcadas y los mismos hombros que el hombre
  (los del `rig`, para no revisar poses). Escote **redondo** y **sin línea de pecho**: la silueta
  se marca con cintura y cadera. La faja sigue la cintura de cada torso.
- **[Hoy]** **Seis peinados** (`hair`): moño, trenza, coletas, melena con flequillo, media melena y coleta
  alta, con las tres capas de siempre. Sin barba: la apariencia la guarda y el arte no la pinta.
  - El moño va en `encima` (no en `detras`) para que un sombrero lo tape; la coleta alta va en
    `detras` y asoma tras un sombrero, y se acepta.
  - **La trenza cuelga por el lado `-x`**: en `+x` la tapa el brazo de delante.
  - El flequillo de la melena acaba en y = −33 para no tapar la ceja subida.
- **[Hoy]** **Pestañas por expresión**, después de los ojos: párpado y dos pestañas en `neutral` y
  `esfuerzo`, colgando en `parpadeo`, hacia fuera en `alegria` y `socarrona`. **Ninguna en `dolor`
  ni `derrotado`**.
- **[Hoy]** **Cejas +1,5 hacia arriba** (con `desplaza`) para dejar sitio a las pestañas. Las cejas del gesto
  (V del esfuerzo, la enarcada) no se mueven.
- **[Hoy]** **Chirlo**: el claro de piel del ojo derecho crece (`CLARO_DEL_OJO_MUJER`) para cubrir párpado y
  pestañas; la cicatriz se corta limpia alrededor del ojo, asoma sobre la ceja y sigue por la
  mejilla.
- **[Probado]** Pestañas en `dolor` y `derrotado`: en `> <` y `x x` salían como brotes en las puntas. Y la
  pestaña de arriba de los ojos abiertos hasta y = −29,2: tocaba la ceja subida, y se acortó (hasta
  y = −28,6).

#### Atuendos (`outfit`, 0–5)

**[Hoy]** Seis trajes en `ATUENDOS` (`parts.ts`), en el orden del campo: **jubón** (el de siempre, el 0),
**chaleco** sobre camisa, **tirantes** con camiseta sin mangas, **mandil** de cuero curtido con la
manga remangada, **blusón** hasta medio muslo y **remiendos** (bajo roto en picos, manga rota,
escote y barriga rasgados y un parche cosido en la rodilla). Cambian la silueta, no un detalle: la franja clara del
chaleco, los brazos al aire, el faldón sobre los muslos, los picos del bajo.

- **[Fijo]** **Un atuendo es una función del cuerpo** (`Cuerpo`: silueta, escote, faja y la media anchura del
  canto de abajo de la faja) más una manga. Lo que pinta dentro de la silueta cabe en la más estrecha
  de las seis (la luchadora enjuta, 8,5 de media en la cintura), así que cada pieza se dibuja una vez
  y vale para los seis cuerpos, como los pelos contra la calota.
- **[Fijo]** **La silueta va primero y en `ropa`**: de ella saca `torsoGirado` la costura del costado. Al girar,
  la silueta adelgaza y todo lo de dentro (camisa, tirantes, mandil, parches) adelgaza igual y se corre
  con el pecho, como el escote. La faja no se mueve: va marcada (`fija`), no se reconoce por su tinte, porque
  los tirantes también son `ropa2` y se quedaban de frente con el pecho girado. Una pieza que cuelga de la cintura lleva
  `gira` (el giro mínimo que toma): por debajo de la faja la torsión es 0, y sin él el mandil se quedaba
  de frente con el peleón a tres cuartos. Solo pares x,y: el giro no sabe de arcos.
- **[Fijo]** **Lo que va encima tiene que leerse puesto.**
- **[Fijo]** **En guardia los brazos cruzados tapan el pecho**, y lo que solo se ve de frente no basta. Cada
  atuendo necesita algo que se vea fuera de los brazos.
- **[Fijo]** **Los peleones de antes** no tienen el campo y lo sacan de su slug (§1.3), así que estrenan ropa.
  Si el suyo no es el jubón, su dueño puede elegir **una sola vez** seguir con el jubón: la ficha le
  enseña los dos retratos (`EstrenarRopa.tsx`), y `POST /api/brutes/:slug/outfit` guarda el campo (el
  0 o el derivado). Con el campo guardado ya no hay nada pendiente. La regla vive en el motor
  (`outfitPending`, `chooseOutfit`). Los de la casa no eligen.
- **[Fijo]** Las repeticiones guardan la apariencia del momento, sin el campo: un combate antiguo se ve con el
  atuendo derivado aunque el dueño haya elegido el jubón después.
- **[Hoy]** **Todos conservan la faja en `ropa2`**: es lo que separa a dos peleones del mismo color.
- **[Hoy]** **El torso se pinta encima de las piernas**, así que el mandil y el faldón del blusón bajan por los
  muslos sin tocar las piernas. Revisado en todas las animaciones (`poses.svg`): al andar y al esquivar,
  la pierna sale por debajo del faldón.
- **[Hoy]** Los tirantes son de `ropa2` porque en `cuero` se perdían contra el contorno.
- **[Hoy]** El mandil sube hasta el escote (el cuello tapa la tira, que así pasa por detrás) y va por encima
  de la faja, sin atadura dibujada: la faja asoma a los lados. Lo que lo hace mandil es la silueta de mandil
  de verdad: peto estrecho, sisas curvadas hacia dentro que se abren de golpe al ancho del cuerpo, falda
  ancha que baja abriéndose sobre los muslos con las esquinas redondeadas, y un bolsillo ancho con el fondo
  redondeado y su vista arriba.
- **[Hoy]** Los remiendos llevan el bajo roto en picos bajo la faja (hasta y = 13: la faja llega a y = 4) y un
  parche en la rodilla de la pierna de delante (`rodilla`, lo que el atuendo cose sobre esa pierna). Con el
  trazo grueso, lo que se lee de los remiendos es la rotura, porque cambia la silueta; un parche solo se lee
  si es una pieza grande y aparte. Los rasgones de la camisa (el escote abierto hacia abajo y un agujero en
  la barriga, sobre la faja, que asoma en guardia) son grandes y de pocos dientes. El de la rodilla es del
  color de la faja, torcido 12° y más estrecho que la pernera, y va cosido con un aspa de tinta por dentro,
  sin cruzar su contorno.
- **[Probado]** En el mandil: atarlo con algo propio (cordón de cuero o de lona, tiras a los costados, un
  lazo), porque ponía dos bandas en la cintura y se leía como un ribete de la faja; meterlo bajo la faja, que
  lo tapaba; un peto recto que se abría poco a poco (un babero largo); y detalles pequeños (un martillo
  asomando, mangos, remaches, la tira del cuello), porque el contorno de 3 se come lo que no pasa de 6
  unidades. Un bolsillo de lona clara era una etiqueta, y en el pecho los mandiles no llevan. En cuero
  oscuro, como las botas, se fundía con el pantalón.
- **[Probado]** En los remiendos: un parche en el pecho (un colgante, y en guardia lo tapan los brazos),
  puntadas de trazo 1,2 que cruzaban el canto del parche (no se veían), cuatro parches pequeños sin coser,
  dos de ellos en los hombros (botones y charreteras), una raya en medio del faldón (se leía como un pantalón
  corto), un siete con la piel asomando (parecía el botón de reproducir), un zurcido en zigzag (un «3») y la
  raya del bíceps en el brazo desnudo (un arañazo). Rasgones con dientes pequeños: el contorno de 3 los
  volvía un garabato. El parche de la rodilla en lienzo y de canto a canto parecía un vendaje.

La hoja `atuendos.svg` pone cada atuendo en los seis cuerpos, de frente y en guardia.

#### Sombreros (preparado, sin campo todavía)

`Appearance` no tiene campo `hat`. La cabeza ya admite uno: `montarCabeza(rasgos, sombrero)`
pinta `bajoSombrero` en vez de `encima` y el sombrero al final. Un sombrero se dibuja contra la
calota con el ala en `LINEA_DEL_SOMBRERO` (y = −31) y dentro de ±21. La hoja `cabezas.svg`
prueba los seis pelos sobre las cuatro cabezas con dos sombreros de prueba (boina y ala), que
solo existen en la hoja.

Si se añade el campo, decidir antes si los peleones ya creados lo derivan del slug (§1.3) o se
quedan sin sombrero: derivarlo les cambia la cara.

#### Orden de pintado dentro de `head`

Cuello → pelo de detrás → orejas → cráneo → barba → nariz → marca en la piel → pelo de encima
(o lo que asoma bajo el sombrero) → cejas → ojos → boca → marca puesta → sombrero.

- **[Fijo]** El parche va después de los ojos para taparlo, y no al revés.
- **[Hoy]** El pelo de detrás va antes que el cráneo para enmarcar la cara en vez de taparla.
- **[Hoy]** La barba va antes que el pelo para que las patillas queden bajo la melena.
- **[Hoy]** El chirlo va antes que el pelo para que cada nacimiento de pelo lo corte; pintado después
  quedaba encima del flequillo.

#### Qué cambia más la cara

Al dibujarlo se ve que **las cejas y la boca pesan más que el pelo**: dos peleones con el mismo
cuerpo y distinta expresión se leen como personajes distintos, y son las rutas más baratas de
todo el lote (dos trazos cada una). Si hubiera que recortar el alcance, se recortan primero las
barbas, nunca las cejas.

---

## Parte 2 — Tokens de interfaz

Dirección elegida: la paleta del arte manda. La interfaz deja de ignorar `parts.ts`.

### 2.1 Dónde viven

Los valores, en `packages/shared/src/tokens.ts` (los usan la interfaz y el arte) y como variables en
`:root` de `apps/web/src/styles.css`. **Qué significa cada uno y cómo se usa está en
[`apps/web/DESIGN.md`](apps/web/DESIGN.md)**, que es lo que leen los agentes de diseño. Un test
(`apps/web/src/tokens.test.ts`) falla si las tres copias dejan de coincidir.

### 2.2 Los tokens

En `apps/web/DESIGN.md`: colores, escala de tipo (14 · 15 · 17 · 19 · 21 · 25 · 34 · 56 px), espaciado
en múltiplos de 4, el cartel de cada pantalla y los dos únicos usos del color con significado (el
cartel de madera y oro, y «Ganó»/«Perdió»). La regla de fondo no cambia: **no se escribe un tamaño ni
un espaciado a mano**; si falta un paso, se añade a `:root` y a DESIGN.md.

### 2.3 El lienzo de combate, dentro de la paleta

Hecho. Los valores viven en `LIENZO` (`packages/shared/src/tokens.ts`):

| Qué                         | Antes      | Ahora                                        |
| --------------------------- | ---------- | -------------------------------------------- |
| Fondo del lienzo            | `0xf6f6f4` | `#e2d3b6` (`--papel-hondo`, no `--papel`)    |
| Línea de suelo              | `0xd8d4cc` | `#c9b894`                                    |
| Relleno de la barra de vida | `0x8fbf5a` | `#5f7245` (`PALETA.ropa[2]`, también `--vida`) |

El fondo no es `--papel` como pedía este documento: con el mismo color que la página, el
combate no se leía como superficie propia. Va en la superficie hundida.

Los textos del lienzo (carteles, números de daño, nombre de los bichos) van en Alegreya o
Alegreya Sans con la tinta de la paleta. No queda `Georgia` ni gris suelto.

### 2.4 Componentes

Los de base viven en `ui.tsx` (`Boton`, `Tarjeta`, `Chips`, `Estadistica`, `Barra`, `Pagina`,
`TarjetaBoton`), y los propios del juego en su archivo (`Escenario`, `NadieAqui`, `EscenaCombate`,
`CompartirEnlace`, `Resultado`). Cómo se ven y se comportan: `apps/web/DESIGN.md`, sección
Components. Dos reglas de código que siguen aquí:

- Un enlace que parece botón es `<Link className="boton">`, nunca un `<Boton>` dentro de un `<Link>`.
- Los `style={{}}` que quedan son anchos que salen de los datos (barras). Nada más va en línea.

### 2.5 Responsive

Punto de corte único en **48rem**, y se mantiene: no hay otro ancho en `styles.css`. Aparte
solo están `(hover: hover)`, para que el hover no se quede pegado en táctil, y
`prefers-reduced-motion`.

**Ranking en móvil: lista densa de tres columnas, no tarjetas ni scroll horizontal.**

- Un solo panel con todas las filas dentro, no una tarjeta por peleón. Separador de 2px entre
  filas. Entran 13 filas en 390 px; con tarjetas entrarían 7, y un ranking se recorre buscando,
  no leyendo.
- Tres columnas: **puesto** (34 px, alineado a la derecha, en `--tinta-suave`), **nombre**
  (crece), y **nivel con récord apilados** y alineados a la derecha. Juntar nivel y récord en
  una columna es lo que permite pasar de cuatro columnas a tres sin perder ningún dato.
- **El nombre necesita `overflow: hidden; text-overflow: ellipsis; white-space: nowrap`.** El
  límite de nombre son 20 caracteres y a 390 px los largos empujan la columna de nivel fuera de
  la pantalla.
- **Barra fija al pie con el puesto propio**, fuera del área que hace scroll, con el mismo
  formato de tres columnas que las filas y la etiqueta «Tu peleón». Es un enlace a la ficha. El
  dato ya existe: `rank` viene en `GET /api/brutes/:slug`; hay que añadirlo a la respuesta del
  ranking o pedir la ficha propia aparte. Si el visitante no tiene peleón, la barra no se pinta.
- Cada fila entera es el enlace, no solo el nombre: a 390 px el objetivo táctil es la fila.
- Por encima de 48rem, la tabla de cuatro columnas de siempre, con la fila propia destacada al
  pie en un panel `--papel-hondo`.
- El puesto de la barra propia sale de la ficha (`GET /api/brutes/:slug`) y tiene que
  desempatar igual que la lista: nivel, victorias y, a igualdad, el más veterano
  (`puestoDe` en `apps/server/src/routes.ts`). Si no, la barra y la fila dicen puestos
  distintos.
- Los tres primeros llevan el puesto en `.cartel`.
- **Sin retratos en el ranking por ahora.** Requiere añadir `appearance` a la respuesta y son 50
  personajes SVG por pantalla. Se reevalúa cuando el resto esté hecho.
- La ficha en móvil: estadísticas en una fila de cinco tarjetas estrechas (hecho). **Sin
  hacer:** retrato pequeño junto al nombre y botón de pelea fijo abajo, fuera del área que
  hace scroll; hoy el retrato va grande dentro de la tarjeta y el botón en la tarjeta de
  acciones.

### 2.6 Modo oscuro

No se hace. Los tokens quedan preparados (todos los colores pasan por variable), pero un juego
de fondo de papel con trazo oscuro no tiene versión oscura evidente, y el arte del combate no la
tiene en absoluto. Si se pide más adelante, es un trabajo de arte, no de CSS.

---

## Parte 3 — Pendiente

Lo de las partes 1 y 2 está hecho (historial en git). Queda: la ficha en móvil con el botón de pelea
fijo (§2.5), los sombreros (§1.6, ya preparados en el dibujo pero sin campo en `Appearance`) y el modo
oscuro, que sigue sin hacerse a propósito (§2.6).

## Cuidado con esto

- **Los textos del e2e son contrato.** «Nombre del peleón», «Crear», «Ir al final», «Buscar
  pelea», «Elegir mejora», «Retrato del peleón», «Guarda este enlace», «Se acabó en N turnos»,
  «Ganó»/«Perdió» y la clase `.rejilla`. Si un rediseño cambia alguno, se actualiza el test en
  el mismo commit, nunca después.
- Cambiar arte y animaciones **no** sube `ENGINE_VERSION`. Ampliar los rangos de
  `rollAppearance` tampoco, porque la apariencia está guardada.
- Tras tocar el motor, volver a correr `pnpm seed`: los bots se quedan congelados.
