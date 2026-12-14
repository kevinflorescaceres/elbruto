# Peleón nuevo: trabajo aparcado (2026-12-13)

Bocetos de la Fase 0.2 del plan de apariencia elegible. **Aparcado por decisión de Kevin:** primero se
cambia todo lo demás (interfaz); el peleón actual es de lo que mejor funciona hoy. Se retoma después.
Copia de `apps/web/.impeccable/mocks/fase02/` (ignorada por git). Para verlos: `python3 -m http.server`
en esta carpeta y abrir `peleones4.html`.

## Archivos

- `peleon4.js` + `peleones4.html`: **la vuelta buena (4.ª)**. Cara de los peleones de hoy, contorno continuo,
  torso en dos piezas, 14 atuendos de taberna, ojos y nariz nuevos, tabla de rasgos. `hoja4.html`: hoja de pruebas.
- `peleon2.js` + `peleones3.html`: 3.ª vuelta, fantasía medieval (F «Mesa de taberna», G «Baraja de taberna»).
  A Kevin le gustó el refinamiento (extremidades afiladas, botas, cinturón, armas), **no los ojos pequeños**.
- `peleon.js`, `hoja.html`, `hoja2.html`: 1.ª y 2.ª vuelta (caricatura moderna). Rechazadas: iguales en todas
  las direcciones y no le gustaron.
- `candidatos.md`: las listas de direcciones de cada tirada.

## Lo que quiere Kevin del peleón

- Rasgos parecidos a los de hoy: cabeza grande y de frente, **ojos grandes**, cara simple y expresiva.
- Atuendos «de taberna», al menos 12, en colores apagados (nada chillón); que no sea caricatura de pobreza
  ni demasiado infantil.
- Arreglar la estructura: el brazo mal doblado escondido por el torso y el torso inmóvil.

## Diagnóstico de la estructura actual (`parts.ts`, `poses.ts`)

- **Brazo:** dos cápsulas con contorno propio. En `COMBATE` el antebrazo de atrás (−1,7 rad) se dobla sobre el
  brazo (−0,5) y los contornos se cruzan: el codo se lee como una X de palos, tapado por el torso.
- **Torso:** un bloque. Solo rota, se desplaza o hace `giro` (`GIROS`, `torsoGirado` estrecha la x entre los
  hombros y la faja). No se dobla por la cintura, los hombros no se inclinan, la cadera no gira.
- **Cabeza:** siempre frontal, pegada al torso; solo rota.

## Propuesta probada en `peleon4.js`

- **Contorno continuo:** cada extremidad en dos pasadas (silueta en tinta, luego color): codo y rodilla son una
  sola forma. En Pixi serían dos capas por extremidad.
- **Torso en dos piezas:** vientre/faldón cuelgan de la cadera; el pecho gira sobre la faja, que tapa la junta.
  Cada pose mueve cadera, pecho y cabeza por separado.
- **Guardia con el codo hacia fuera:** puño de atrás delante del mentón, no doblado sobre el pecho.
- **Rasgos corridos hacia el rival** con la cara de frente.

## Rasgos: hoy y propuesta

| Campo | Hoy | Se lee a 72 px | Propuesta |
|---|---|---|---|
| Complexión | 3 | débil | 3 siluetas distintas (flaco alto, fornido de hombros, gordo con barriga) |
| Cráneo | 4 | débil (solo la cuadrada) | 4 formas de verdad: redonda, cuadrada, pera, huevo |
| Ojos | — | todos un punto | **nuevo**, 4, todos grandes; aro claro en pieles oscuras |
| Nariz | — | no hay | **nuevo**, 4: trazo, papa, gancho, chata |
| Cejas | 4 | fuerte | igual |
| Boca | 4 | débil | 4: ladeada, recta, dientes, mellada |
| Barba | 6 | fuerte | igual |
| Pelo | 6 | fuerte | igual (más largo en mujer) |
| Piel | 9 (1 retirada) | dos pares casi iguales | 8 separadas, hasta muy oscura |
| Marca | 6 (3 vacías) | débil | 4: sin, cicatriz, parche, pañuelo |
| Atuendo | 6 | medio | 14 de taberna (tabernero, jubón, herrero, fraile, juglar, sereno, cazador, pastor, molinero, buhonero, mozo de cuadra, pescador, carretero, escudero) |
| Color de ropa/faja | 8+8 | débil | lo fija cada atuendo (2 telas) |

Ojos, nariz y atuendos nuevos salen del slug en los peleones guardados (como `brow`/`outfit`): nadie pierde su cara.

## Pendiente cuando se retome

- Las complexiones se diferencian poco (la barriga del gordo casi no se ve).
- Los cráneos 0, 2 y 3 se parecen demasiado.
- Kevin aún no ha opinado sobre la 4.ª vuelta.
- Después: llevarlo a `parts.ts`/`poses.ts` y a los tres renderers (`Fighter.tsx`, `pixiRig.ts`, `svg.ts`).
