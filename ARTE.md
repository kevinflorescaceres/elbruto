# ARTE.md — el peleón

Reglas del dibujo del peleón: qué campos tiene su apariencia, cuánto se distinguen, cómo se guarda,
qué puede elegir quien juega y cómo se dibuja cada pieza. Nada más.

- La **interfaz** (tokens, letras, componentes, pantallas) está en `apps/web/DESIGN.md`.
- La **técnica** (los tres renderers, las hojas de contacto, `og.png`, los iconos) está en
  `.claude/rules/arte.md`.
- Lo que se **probó y se descartó**, con sus motivos, está en `docs/arte-bitacora.md`. Antes de
  intentar algo con una pieza, mira si ya se probó.
- `plan.md` §11 (contenido original) manda sobre todo esto y no se negocia.

El rediseño del peleón está aparcado desde el 2026-12-13, tras cuatro vueltas
(`docs/superpowers/specs/2026-12-13-peleon-nuevo/README.md`). Estas reglas describen el peleón de hoy.

---

## 1. Variedad

### Los campos

`Appearance` (`packages/engine/src/types.ts`). Los rangos los fija el motor (`rollAppearance` y
`RANGOS_POR_SEMILLA` en `brute.ts`). Las piezas, `apps/web/src/art/parts.ts`.

| Campo         | Valores | Qué es                                                                                 |
| ------------- | ------- | -------------------------------------------------------------------------------------- |
| `gender`      | 2       | hombre (también si falta) o mujer: cambia torso y peinados                             |
| `body`        | 3       | complexión: enjuto, recio, medio                                                       |
| `head`        | 4       | mandíbula: redonda, cuadrada, alargada, de pómulos                                     |
| `hair`        | 6       | peinado (seis de hombre y seis de mujer)                                               |
| `skinColor`   | 9       | piel; la 4 está retirada (§5) y se pinta con la 3                                      |
| `hairColor`   | 6       | color de pelo y barba                                                                  |
| `clothColor`  | 8       | color de la ropa                                                                       |
| `clothColor2` | 8       | color de la faja; si coincide con la ropa se pinta el siguiente (§6)                   |
| `brow`        | 4       | recta, caída, arqueada, partida por cicatriz                                           |
| `mouth`       | 4       | la de siempre, torcida, apretada, mellada                                              |
| `beard`       | 6       | sin barba, perilla, bigote, patillas, barba corta, barba cerrada; en mujer no se pinta |
| `mark`        | 6       | nada, nada, nada, chirlo, parche, diadema                                              |
| `outfit`      | 6       | jubón, chaleco, tirantes, mandil, blusón, remiendos (§6)                               |

`mark` lleva tres valores vacíos a propósito: la mitad de los peleones no debe tener marca, o deja de
ser una marca.

**Ningún valor queda sin pieza propia.** Un rango del motor nunca supera las variantes dibujadas; el
test «cobertura de apariencia» (`art.test.ts`) lo caza.

### Cuánto se distinguen (medido el 2026-12-13)

Los documentos de antes daban 9,95 M o 79,6 M de apariencias. **Ninguna cifra vale.** La medida del
diagnóstico (`docs/superpowers/specs/2026-12-13-diagnostico-arte-estilo.md` §3) da:

- unos 446 M de combinaciones distintas en hombres y 74 M en mujeres;
- solo **432 siluetas**;
- unas **1.650 combinaciones que se leen de un vistazo**. Esa es la variedad real.

Qué campo se distingue a 72 px:

| Se distingue                                                                                  | Apenas o nada                                                                                                                                                                 |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pelo; barba (salvo patillas); color de pelo (salvo negro y castaño); cejas (a 72 px, no a 40) | complexión (solo cambia el ancho del torso); cabeza (la cuadrada sí); boca (la mellada en reposo es igual a la 0); faja; color de ropa; marca; sexo (solo se lee por el pelo) |

Además: el contorno se pierde contra el pelo negro (1,04:1), el castaño (1,61:1) y seis de las ocho
ropas (menos de 3:1); las pieles 7 y 8 (ΔE 4,4) y la 0 y la 6 (ΔE 4,8) casi no se separan; con
deuteranopía se confunden las ropas 0, 2 y 5, la 1 y la 4, y los pelos 2 y 5.

### Reglas

- **Una variante nueva tiene que verse distinta al tamaño en que vive el peleón**: unos 40 px en las
  listas, unos 100 en el combate y unos 300 en la ficha. Si solo se distingue a 300, no aporta
  variedad: es un detalle.
- **Las cejas y la boca pesan más que el pelo.** Dos peleones con el mismo cuerpo y distinta
  expresión se leen como personajes distintos, y son las rutas más baratas (dos trazos). Si hubiera
  que recortar alcance, se recortan primero las barbas, nunca las cejas.
- Un color nuevo de piel, pelo o ropa se mide antes de entrar: contraste con la tinta, ΔE con su
  vecino de paleta (las pieles entre sí, unos 15; nunca menos de 9) y cómo se ve con deuteranopía.

---

## 2. La apariencia guardada

- **Se guarda en la base al crear** (`Brute.appearance`, JSON). Cambiar el arte no cambia la cara de
  nadie. Si una variante se retira o se redibuja, cada campo conserva su significado y su número de
  valores, o se define un mapa explícito como `PIELES_RETIRADAS`.
- **Cada combate guarda la apariencia del momento.** Una repetición antigua se ve como era entonces,
  aunque el peleón haya cambiado de ropa o de aspecto después.
- **La apariencia no cambia con el nivel.** Unas cicatrices tras muchas derrotas serían una regla de
  juego, no arte.
- **No hay accesorios que dependan del equipo** (un sombrero por llevar un arma, etc.).

### Semilla por campo

Cada campo añadido después de los seis primeros tiene su propia semilla, independiente del orden de
consumo del PRNG (`RANGOS_POR_SEMILLA`). `gender` no: lo elige quien juega.

```
fieldSeed(slug, campo) = hashString(slug + ':' + campo)
appearance.beard = mulberry32(fieldSeed(slug, 'beard'))() escalado al rango
```

- Añadir un campo mañana no toca ningún campo existente.
- Los peleones ya creados obtienen el campo nuevo **calculado desde su propio slug**, no un valor por
  defecto: `lookFrom()` lo calcula si falta en el JSON guardado. No se rellena la base.
- Los seis primeros (`body`, `head`, `hair`, `skinColor`, `hairColor`, `clothColor`) siguen saliendo
  del PRNG secuencial, en el mismo orden: meter una tirada antes de `rollAppearance` cambiaría la cara
  de todos. Ampliar el rango de un `randInt` no mueve la secuencia (gasta un número sea cual sea), así
  que solo cambia el valor de los nombres aún no creados. `apariencia.test.ts` fija la cara de una
  lista de nombres conocidos y falla si alguna cambia.

### Atuendos de los peleones de antes

Los creados antes de los atuendos no tienen el campo y lo sacan de su slug, así que estrenaron ropa.
Si el suyo no es el jubón, su dueño puede elegir **una sola vez** seguir con el jubón: la ficha le
enseña los dos retratos (`EstrenarRopa.tsx`) y `POST /api/brutes/:slug/outfit` guarda el campo. La
regla vive en el motor (`outfitPending`, `chooseOutfit`). Los bots no eligen.

---

## 3. La apariencia elegible

Decidida el 2026-12-13, por construir (`PRODUCT.md`, Positioning). Por defecto, la cara sale del
nombre. Al crear, quien juega puede personalizarla; los peleones de antes tienen un cambio único,
sexo incluido. Las estadísticas y la maña nunca se eligen.

- **Se puede elegir todo**: sexo, complexión, cabeza, pelo y su color, piel, cejas, boca, barba,
  marca, atuendo y los colores de la ropa y de la faja.
- **Cada opción del editor tiene que verse distinta** en el retrato del editor. Una opción que no
  cambia nada a la vista es un error: o se redibuja la variante, o el editor no la ofrece por separado.
  La tabla de §1 dice hoy qué campos fallan.
- **Valores que no se ofrecen**, aunque el motor los admita:
  - `mark` 0, 1 y 2 son una sola opción, «sin marca»;
  - la piel 4 (retirada);
  - la faja del mismo color que la ropa (se pintaría la siguiente);
  - la barba en mujer (no se pinta; el editor la oculta y el valor se guarda igual).
- **Una variante nueva entra en el editor en el mismo cambio** que la dibuja (`OPCIONES_APARIENCIA`
  en `apps/web/src/art/`, con su test de opciones en rango y sin duplicados visuales).
- La paleta del editor tiene que separar las pieles entre sí y no colapsar con daltonismo (§1).

---

## 4. Reglas de dibujo

- **Las cuatro cabezas comparten la calota.** Solo cambian de la sien para abajo; cualquier pelo o
  sombrero se dibuja una vez contra la calota común y encaja en las cuatro.
- Las piezas de cara (`brow`, `mouth`, `beard`, `mark`) son formas dentro de la lista de `head`, en el
  orden de §6 (lo aplica `montarCabeza`).
- `beard` usa el tinte `pelo`: queda del color de la cabeza sin trabajo extra.
- **Cada marca va en su capa.** Lo que está en la piel (el chirlo, una línea `oscuro`) se pinta antes
  que el pelo; lo que se lleva puesto (el parche `oscuro`, la diadema `trapo`), después de los ojos.
- **Colisiones:** ninguna barba tapa la boca mellada. Si ocurre en alguna combinación, se ajusta la
  ruta de la barba; no se excluye la combinación, porque excluir rompe el reparto uniforme.
- **Nada tapa las cejas.** Entre las cejas y la coronilla hay unas 7 unidades y ahí no cabe una venda
  con su trazo: la marca 5 es una diadema sobre el pelo. Los flequillos acaban por encima de las cejas
  de luchadora (1,5 más altas), y la ceja enarcada de la socarrona es baja y corta. La V del esfuerzo
  sí roza el pelo: es un ceño. El test de las cejas mide, de frente y en guardia, qué parte de cada
  ceja cae sobre el pelo o lo puesto, y falla por encima del 30 %.
- **El bigote tapa la boca abierta**, como uno de verdad. Al mellado con bigote no se le ve el hueco.
- **Ninguna boca pasa de la barbilla.** `encajarBoca` mide cada boca, ya corrida por el giro de la
  cabeza, contra el borde de dentro de su cabeza y la encoge desde arriba si no cabe. Una boca nueva
  no pide nada más: el test de la barbilla la recorre en las cuatro cabezas y los giros.
- **La mellada** es una sonrisa torcida abierta con el hueco de un diente a un lado (en medio parecían
  paletas separadas). En reposo la boca va cerrada; la mellada es su media sonrisa, y el hueco sale
  también en la risa, el quejido y el esfuerzo (`mellar`). Igual en luchadoras.
- **Las bocas con dientes llevan contorno más fino**: 1,8 la mellada y 1,5 la mueca del esfuerzo. Con
  el de los rasgos (2,4) se comía los dientes.
- **Brillo en la pupila**: los ojos abiertos llevan un punto `trapo` del mismo lado en los dos ojos,
  igual en todas las pieles. Se revisa en la hoja `pieles.svg`.
- **El peleón de combate está en guardia, legible en las poses que se sostienen** (carga, contacto,
  guardia): ahí el arma no tapa la cara ni se pierde contra ropa de su tono. Entre una y otra, que el
  arma cruce el cuerpo vende el movimiento y no se corrige. La técnica está en `.claude/rules/arte.md`.
- Cada pieza nueva se revisa en la hoja de contacto (`pnpm --filter @camorra/web art <dir>`) antes de
  darla por buena.

---

## 5. Lo que no se hace

- **Nunca luz alrededor de un rasgo, ni un tratamiento solo para unas pieles.** Un halo claro en la
  boca es el rasgo de la caricatura racista, y tratar aparte unas pieles las marca como distintas. Si
  un rasgo no se lee, se cambia su forma en todas las pieles por igual.
- **La piel 4 (`#6f4529`) está retirada** hasta que el dibujo cambie de una forma que deje leerla:
  sobre ella la tinta se queda en 2:1 y cejas, boca y el cruce de antebrazos se pierden. Quien la tiene
  se pinta con la 3 (`PIELES_RETIRADAS`); el motor la sigue sorteando y la apariencia guardada no
  cambia, así que al volver a la paleta la recuperan todos. **El juego no tiene piel oscura de verdad,
  y la causa es el estilo** (rasgos en tinta oscura sobre la piel). Es una deuda, no una decisión de
  diseño. Lo que se probó: `docs/arte-bitacora.md`.
- **Nueve pieles** (0-8 desde el 2026-12-06). Las cuatro últimas aportan subtonos que no había:
  rosado frío muy claro (`#f7ded3`), dorado claro (`#ecc99a`), dorado medio (`#c99f68`) y oliva
  (`#b9956a`). Un tono no es una nacionalidad, y no hay «piel amarilla»: la de Asia oriental y del
  sudeste va de clara a media con subtono dorado u oliva.
- La piel 3 es `#a66e48` (3,84:1 contra la tinta). Más clara deja de ser otra piel: a 4,5:1 quedaría a
  ΔE 6,7 de la 2.

---

## 6. Geometría

**Las rutas viven en `apps/web/src/art/parts.ts`, y solo ahí.** Aquí quedan las medidas y las reglas
que no se ven leyendo una ruta suelta.

Cada parte del rig usa sus propias coordenadas: origen en su articulación y la altura crece hacia −y.

**Dos tintes** propios en la unión `Tinte`: `cuero` (`#5b3a22`: botas, correas) y `trapo` (`#d8c9a8`:
vendas, dientes, brillo de la pupila).

**La faja** (`clothColor2`, misma paleta `ropa`): si coincide con `clothColor`, se toma el siguiente
de la lista. Sin esto desaparece dentro de la ropa.

### Cuerpo

- **Complexiones** (`COMPLEXIONES`): enjuto, recio y medio. Cambian los hombros y la cintura. El recio
  lleva barriga sobre la faja.
- **Hombros por complexión**: los brazos cuelgan a 13, 20 o 17 unidades del centro. Por eso `Look`
  trae su propio `rig` y los renderers lo leen a él, no el `RIG` base.
- **Faja** a la medida de la cintura de cada complexión, algo más ancha que el torso. **Escote** en
  pico, en `piel`.
- **Brazo**: manga hasta el codo, en una pieza. **Antebrazo**: grueso arriba y fino en la muñeca.
  **Puño**: un mazo cuadrado con la raya de los nudillos, centrado en (0, −1) de la mano, donde montan
  las armas.
- **Piernas** abiertas 2,5 unidades en el tobillo, con rodilla (`RODILLA`). **Botas** con vuelta en
  la caña y suela, cada una apuntando hacia su lado.

### Cabeza

Origen en la base del cuello; el borde de arriba del torso cae en y = −3.

- **Calota común**: semicúpula de anchura ±17 en y = −26, con la cima en y = −42.
- **Cuatro mandíbulas** bajo la calota: redonda, cuadrada, alargada (barbilla en y = −3) y de pómulos.
- **Cuello** corto y ancho, sin trazo abajo para que entre en el escote. **Orejas** detrás del cráneo.
- **Rasgos**: cejas en y = −28,5, ojos en (±7, −24), nariz (una línea) en −18,5 y boca en −13.
- **Barbas**: las que tapan la mandíbula (corta y cerrada) son algo más anchas que la más ancha de las
  cuatro. Las patillas van sin contorno y por dentro del borde de la cara: con trazo propio parecían
  auriculares.
- **Pelos**, en tres capas (`Peinado`): `detras` (antes que el cráneo: melena, coleta), `encima` (sobre
  la calota) y `bajoSombrero` (lo que asoma bajo un ala).
- **La cresta llega a y = −55** de la cabeza, −125 del peleón. **El `viewBox` del retrato llega a
  −128**: `viewBox="-58 -128 116 136"`.

### Luchadoras

`gender: 'female'` cambia cuerpo y cabeza (`TORSOS_MUJER`, `PELOS_MUJER`, `PESTANAS`,
`CLARO_DEL_OJO_MUJER`). Cabezas, bocas, marcas, brazos, piernas y paleta son las mismas.

- **Torsos**: uno por complexión, con cintura y cadera marcadas y los mismos hombros que el hombre.
  Escote **redondo** y **sin línea de pecho**: la silueta se marca con cintura y cadera.
- **Seis peinados**: moño, trenza, coletas, melena con flequillo, media melena y coleta alta. El moño
  va en `encima` (un sombrero lo tapa); la coleta alta, en `detras`. **La trenza cuelga por el lado
  `-x`**: en `+x` la tapa el brazo de delante. El flequillo de la melena acaba en y = −33.
- **Pestañas por expresión**, después de los ojos; **ninguna en `dolor` ni `derrotado`** (en `> <` y
  `x x` salían como brotes). La de arriba de los ojos abiertos acaba en y = −28,6 para no tocar la ceja.
- **Cejas +1,5 hacia arriba** para dejar sitio a las pestañas; las del gesto no se mueven.
- **Chirlo**: el claro de piel del ojo derecho crece para cubrir párpado y pestañas.

### Atuendos (`outfit`)

Seis trajes en `ATUENDOS`, en el orden del campo: **jubón** (el 0), **chaleco** sobre camisa,
**tirantes** con camiseta sin mangas, **mandil** de cuero con la manga remangada, **blusón** hasta
medio muslo y **remiendos**. Cambian la silueta, no un detalle.

- **Un atuendo es una función del cuerpo** (`Cuerpo`) más una manga. Lo de dentro de la silueta cabe
  en la más estrecha de las seis (la luchadora enjuta, 8,5 de media en la cintura), así que cada pieza
  se dibuja una vez y vale para los seis cuerpos.
- **La silueta va primero y en `ropa`**: de ella saca `torsoGirado` la costura del costado, y todo lo
  de dentro gira con el pecho. La faja va marcada (`fija`) y no gira. Lo que cuelga de la cintura lleva
  `gira` (el giro mínimo que toma). Solo pares x,y: el giro no sabe de arcos.
- **Todos conservan la faja en `ropa2`**: es lo que separa a dos peleones del mismo color. Los tirantes
  van en `ropa2` porque en `cuero` se perdían contra el contorno.
- **El torso se pinta encima de las piernas**: mandil y faldón bajan por los muslos.
- **Lo que va encima tiene que leerse puesto**, y se logra con la silueta, no con detalles: el contorno
  de 3 se come lo que no pasa de 6 unidades.
- **En guardia los brazos tapan el pecho**: cada atuendo necesita algo que se vea fuera de los brazos
  (los remiendos, el bajo roto en picos y el parche de la rodilla de delante, `rodilla`).
- La hoja `atuendos.svg` pone cada atuendo en los seis cuerpos, de frente y en guardia. Lo descartado
  en cada uno: `docs/arte-bitacora.md`.

### Sombreros (preparado, sin campo)

`montarCabeza(rasgos, sombrero)` pinta `bajoSombrero` en vez de `encima` y el sombrero al final. Un
sombrero se dibuja contra la calota con el ala en `LINEA_DEL_SOMBRERO` (y = −31) y dentro de ±21. La
hoja `cabezas.svg` lo prueba con dos sombreros que solo existen en la hoja. Si se añade el campo,
decidir antes si los peleones ya creados lo derivan del slug (§2): derivarlo les cambia la cara.

### Orden de pintado dentro de `head`

Cuello → pelo de detrás → orejas → cráneo → barba → nariz → marca en la piel → pelo de encima (o lo que
asoma bajo el sombrero) → cejas → ojos → boca → marca puesta → sombrero.

- El pelo de detrás va antes que el cráneo para enmarcar la cara en vez de taparla.
- La barba va antes que el pelo para que las patillas queden bajo la melena.
- El chirlo va antes que el pelo para que cada nacimiento de pelo lo corte.
- El parche va después de los ojos para taparlo.

---

## Cuidado con esto

- Cambiar arte y animaciones **no** sube `ENGINE_VERSION`. Ampliar los rangos de `rollAppearance`
  tampoco: la apariencia está guardada.
- Tras tocar el motor, volver a correr `pnpm seed`: los bots se quedan congelados.
