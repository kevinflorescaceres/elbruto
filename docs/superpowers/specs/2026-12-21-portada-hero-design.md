# Portada de quien llega: hero y bloques

Fecha: 2026-12-21. Estado: aprobado por Kevin el 2026-12-21 y corregido el mismo día tras ver el primer resultado.

> **Corrección (manda sobre lo de abajo).** Un hero tiene que llenar el espacio con un dibujo, no con tablas.
> El golpe congelado en un recuadro y el formulario sobre madera se descartan: el hero es la Plaza de la Fuente a
> todo el ancho, con una pelea en bucle en SVG (sin PixiJS) y un cartel de papel con el título y el formulario.
> Los dos PRs son uno. Se añade el bloque de armas y bichos (7c pasa a sí), tres preguntas más (precio, suerte y
> beta) y un cierre que lleva al nombre. La línea «Juego inspirado en…» sale de la portada: ya está en Condiciones.

## Para qué

Quien llega sin peleón ve dos figuras quietas, dos frases y un botón apagado. Nada de la primera pantalla
enseña que esto va de pelearse. Origen: un informe automático de la landing, cuyas 25 sugerencias se responden
al final.

**Objetivo:** que en la primera pantalla se entienda qué es y que crear el peleón no frene a nadie.

**No entra:** la portada de quien ya juega («Hoy en la calle»), paleta y letras nuevas, analítica, cambios de
comportamiento en el servidor (el PR 2 solo mueve la constante `FIGHTS_PER_DAY` a `packages/shared`).

**Sería un fracaso si:** parece una landing genérica, enseña cifras infladas o el formulario queda más lejos que hoy.

## Enfoques

- **A. Golpe congelado en SVG (elegido por Kevin).** Se entiende al instante y pesa poco. Es una sola imagen.
- **B. Combate real en bucle.** Es el juego tal cual, pero carga PixiJS en la portada y distrae del formulario.
- **C. Las figuras de hoy con el formulario dentro del cartel.** Lo más barato, pero sigue sin verse una pelea.

## PR 1: hero

### Escena

- Rosca la Brava acaba de conectar un puñetazo a Matías Puñetas: ella en la pose de impacto, él encajando y con
  cara de dolor, y una marca de impacto entre los dos. Se mantienen sus rótulos.
- Las poses salen de `art/poses.ts` y se dibujan con `figuraDe` (`art/svg.ts`). `Fighter.tsx` solo pinta el reposo
  y no se toca. No hay arte nuevo, salvo la marca de impacto si no se puede reutilizar una.
- Entrada de menos de medio segundo, una sola vez, con CSS (`transform` y `opacity`). Con
  `prefers-reduced-motion`, el golpe sale ya dado.
- Al escribir un nombre, la escena pasa a enseñar a tu peleón en reposo, como ahora.
- Para el lector de pantalla, una sola imagen con texto alternativo: «Rosca la Brava le da un puñetazo a Matías Puñetas».

### Textos

- Título, igual: «Pon un nombre y tendrás un peleón.»
- Bajada, igual: «Lo demás lo deciden él y la mala suerte.»
- Nota, en lugar de «Cada día, unas cuantas peleas…»: «Pelea solo contra otros peleones. Tú miras y, en cada
  nivel, eliges una mejora entre dos.»
- «Otros peleones» y no «los de otra gente»: también hay bots.

### Formulario

- Entra en el cartel de madera, debajo del texto y la escena. En el escritorio, en una fila; en el móvil, en columna.
- «Crear» está encendido desde el principio. Si falta el nombre o el sexo, no se envía nada: la ayuda dice qué
  falta y el foco va a ese campo. Solo se apaga mientras se crea.
- Junto a Hombre/Mujer: «Solo cambia el aspecto.» Sigue sin venir elegido ninguno.
- «Proponer uno» se queda donde está.
- Debajo: «Gratis y sin registro. En beta: las reglas aún cambian.» Solo en la portada, no en los modales.
- El botón y la nota del sexo cambian también en los demás sitios con este formulario (modal de «Crear otro» y
  `CrearAqui`), porque es el mismo componente.

### Móvil

A 390 × 844, el botón «Crear» entero visible sin desplazarse y más arriba que hoy (empieza en 698 px). Se consigue
con una escena más baja y menos aire. A 360 × 640 no se exige.

### Reclutamiento

En `/reclutar/:slug` no cambian el título ni la bajada, y en la escena sigue el maestro. Sí cambian la nota y el formulario.

## PR 2: bloques bajo el hero

Solo para quien ve la portada de llegada. Con enlace de reclutamiento válido no sale «Hoy en la calle».

### 1. «Cómo va»: tres pasos numerados

1. **Lo creas.** Del nombre salen su cara, sus estadísticas y su primera maña.
2. **Buscas pelea.** Eliges rival y miras cómo se apañan. Tienes seis al día.
3. **Sube de nivel.** Te ofrecen dos mejoras y te quedas con una.

El paso 3 lleva un ejemplo con dos opciones reales sacadas de `rollLevelUpOptions`, no escritas a mano. El «seis»
es `FIGHTS_PER_DAY`, que hoy vive en `apps/server/src/db.ts`: se mueve a `packages/shared` para no duplicarlo.

### 2. «Hoy en la calle»

- «Hoy han peleado N peleones», las 3 primeras filas de `/api/hoy` y, si hay, una pelea destacada para ver.
  Enlace «Ver ranking».
- Con menos de 3 filas: título «Los más temidos», las 3 primeras de `/api/ranking` y sin cifra del día.
- Si tampoco hay ranking o falla la carga, el bloque no sale. Nunca un error en la portada de quien llega.
- Mientras carga, reserva su sitio para que la página no salte.
- Reutiliza `FilaRanking` y la fila de `Destacadas`.

### 3. «Antes de que preguntes»: cuatro preguntas en `<details>`

- **¿Hace falta cuenta?** No. Este navegador recuerda tus peleones. La cuenta es opcional y sirve para jugar en otros dispositivos.
- **¿Cómo no lo pierdo?** Al crearlo te damos un enlace de recuperación. Guárdalo, o hazte una cuenta: sin uno de
  los dos, si borras las cookies no hay forma de recuperarlo.
- **¿Quién puede verlo?** Cualquiera con el enlace: el nombre, la ficha y los combates son públicos. No uses
  nombres de personas reales. Enlace a «Condiciones y privacidad».
- **¿Puedo cambiarle el nombre?** No: de él sale el peleón. Elígelo con ganas.

## Comprobaciones

- e2e: `flujo.spec.ts` espera «Crear» apagado sin sexo; pasa a comprobar que al pulsarlo se pide el sexo y no se crea nada.
- Tests nuevos: qué falta en el formulario y a dónde va el foco; elección entre tabla del día, ranking y nada.
- Capturas a 390 y 1366 px: llegada, escribiendo, error, reclutamiento y movimiento reducido. `ux-reviewer` en cada PR.
- Se mide el JS inicial antes y después: el hero no debe añadir PixiJS ni un trozo nuevo.
- Cada PR lleva su entrada en `novedades.ts` y actualiza el brief de la portada (`.impeccable/surfaces/`).

## Respuesta a las 25 sugerencias

| # | Sugerencia | Respuesta |
|---|---|---|
| 1a | Reescribir título y subtítulo con el tipo de juego | **En parte.** El título se queda: pide la acción y tiene voz. Lo explican la nota y la escena |
| 1b | Una frase con el bucle | **Sí.** Nota del hero; el límite diario, en «Cómo va» |
| 1c | 2-3 bullets de beneficios | **No.** Alejan el formulario en el móvil y repiten la nota. «Contenido original» no le importa a quien llega |
| 2a | Explicar «Beta» en una línea | **Sí.** Bajo el botón |
| 2b | Guardado, cuenta y coste junto al formulario | **Sí.** Coste y registro bajo el botón; guardado, en las preguntas |
| 2c | Enlazar condiciones con una frase tranquilizadora | **Sí.** En «¿Quién puede verlo?», no en el hero |
| 3a | Más contraste en el botón y «tarda X segundos» | **En parte.** Botón siempre encendido; sin tiempo, porque no está medido |
| 3b | Aclarar qué pasa al crear | **Sí.** Paso 1; el formulario ya dice «De él salen su cara y sus estadísticas» |
| 3c | Explicar el género | **Sí.** «Solo cambia el aspecto.» |
| 3d | Mantener «Proponer uno» visible | **Sí.** Ya está; no cambia |
| 4a | Tres pasos numerados | **Sí.** «Cómo va» |
| 4b | Qué se ve tras «Crear» | **Sí.** Paso 1 |
| 4c | Explicitar el límite diario | **Sí.** Paso 2 |
| 5a | Top del día o muestra del ranking | **Sí.** Tres filas |
| 5b | Una cifra real | **Sí, otra.** Peleones que han peleado hoy: ya existe y dice más que los creados. No sale si hay pocos |
| 5c | «Ver ranking» visible | **Sí.** En el bloque |
| 6a | 2-3 líneas con el objetivo | **En parte.** Lo cubren los pasos y la tabla del día. No hay «sobrevivir a X peleas»: no se promete |
| 6b | Azar frente a decisiones | **Sí.** Nota del hero y paso 3 |
| 6c | Un ejemplo de elección | **Sí.** Sacado del motor |
| 7a | Lista de 4-6 features | **No.** Es la fórmula genérica y repite los tres pasos |
| 7b | Detalles concretos del sistema | **Sí.** En los pasos: pelea solo, seis al día, una mejora de dos |
| 7c | Módulos de ranking, personalización y coleccionables | **En parte.** El ranking tiene bloque. Armas y ropa no: se descubren jugando y el Glosario está en el menú |
| 8a | 5-7 preguntas | **En parte.** Cuatro: las demás ya las responde la página |
| 8b | Priorizar coste, registro, guardado, duración y azar | **En parte.** Todo resuelto, menos la duración: no hay dato medido |
| 8c | Privacidad del nombre y condiciones | **Sí.** «¿Quién puede verlo?» |
