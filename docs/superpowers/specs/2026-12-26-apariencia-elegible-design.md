# Apariencia elegible

**Por qué:** la gente prueba nombre tras nombre hasta dar con una cara que le guste. El nombre debería ser el que
quieres, y la cara también. Retoma las fases 1 a 3 del plan del 2026-12-13.

Lo marcado con (P) es propuesta de Claude. Maqueta: https://claude.ai/artifact/DCP59sBbHTNSwfhTm5kiVE

**Lo que no puede pasar:** que crear sea más largo para quien no quiere personalizar, que elegir aspecto cambie algo de
la pelea, o que un peleón cambie de cara sin que su dueño lo pida.

## Decidido por Kevin

- La cara sale del nombre, salvo que se personalice. Cifras y maña inicial salen siempre del nombre.
- Todos tienen **un** cambio de aspecto, sexo incluido: los existentes y los nuevos. Personalizar al crear lo gasta.
- Se quita la elección de «Ropa nueva»: cada uno se queda con la ropa con la que se le ve hoy.
- Editor con muestras por pestañas y botón «Al azar».

## Opciones consideradas

1. Flechas por rasgo: simple, pero a ciegas y con 12 filas en el móvil.
2. **Muestras por pestañas (elegida):** cada muestra es tu peleón con esa opción. Más trabajo para que quepa en el móvil.
3. Solo «Otra cara»: repite lo de probar nombres; queda como botón dentro de la 2.

## El editor

- Un `Modal` con el peleón grande y cuatro solapas: Cuerpo (sexo, complexión, piel), Cara (forma, cejas, boca, marca),
  Pelo (peinado, color, barba), Ropa (atuendo, color, segundo color).
- (P) En el móvil, en Cara y Pelo el peleón se ve de cerca.
- «Al azar» cambia todo menos el sexo. Vuelta atrás: «Volver al del nombre» al crear, «Como estaba» en la ficha.
- Cerrar sin «Listo» o «Guardar» descarta.
- Solo se ofrecen opciones que se ven distintas: marca «ninguna» una vez (0-2), piel 4 fuera (retirada), segundo color
  igual al primero fuera, y sin barba para mujer (se conserva guardada por si vuelve a hombre).
- La boca mellada se enseña riendo: en reposo es igual que la sonrisa.
- Cada grupo es un `fieldset` de radios; cada opción tiene nombre de verdad («Bigote»), no un número.

## Al crear

- Botón «Personalizar aspecto» en `FormularioCrear`, así que sale en la portada, la ficha ajena, los finales de combate
  y «Otro peleón». (P) Sin nombre o sexo, dice lo que falta, como «Crear».
- Cambiar el nombre después de personalizar conserva lo elegido. Al crear se vacía.
- La escena y el hero enseñan el aspecto elegido.
- (P) Si lo elegido es igual a lo del nombre, no se envía y el cambio no se gasta.

## En la ficha

- Con el cambio pendiente, solo el dueño ve «¿Le cambias el aspecto?». (P) Va debajo de sus datos y no arriba: puede
  quedarse ahí semanas. La página no se desplaza hasta ella, como hacía «Ropa nueva».
- «Guardar» pide confirmación en el mismo pie: no tiene vuelta atrás.

## Datos y servidor

- **Motor:** una tabla `RANGOS_APARIENCIA`; `createBrute(name, gender, elegida?)` tira lo mismo que hoy y después
  sustituye la apariencia. No cambia el combate: `ENGINE_VERSION` no sube.
- **Shared:** esquema de apariencia elegida con todos los campos y sus máximos. `createBruteBody.appearance` opcional.
  El perfil gana `cambioAspecto`, solo `true` para el dueño.
- **Migración:** `Brute.cambioAspecto Boolean @default(true)`; `false` en los bots. Quien personaliza al crear, `false`.
- **`POST /api/brutes/:slug/appearance`:** dueño, dentro de una transacción que relee; 409 si es bot o ya lo gastó.
  Deja registro propio en el log, como las mejoras; crear con aspecto elegido, también.
- **«Ropa nueva» fuera:** ruta, `outfitPending`, `chooseOutfit`, `EstrenarRopa.tsx` y sus estilos. No hay que tocar
  datos: sin `outfit` guardado, el arte ya pinta el del nombre. (P) `pendingOutfit: false` se sigue enviando un
  despliegue más, porque las pestañas abiertas validan la respuesta con el esquema viejo.
- **`admin rename`** conserva la cara: guarda los campos que faltaban con el slug de antes. Hoy la regenera.
- Los combates guardados no cambian: llevan su propia copia.

## Fuera

Cambios ilimitados, cobrar por cambiar, dibujos nuevos y el rediseño del peleón. Si ese rediseño llega, cada opción
tiene que seguir pareciéndose a la que la gente eligió.

## Entrega

1. **PR 1:** motor, shared, servidor, y «Ropa nueva» fuera.
2. **PR 2:** el editor, al crear y en la ficha, con novedades y `ComoSeJuega.tsx` al día.

Se despliegan juntos. El torneo (#171) también toca `styles.css` y la portada: el segundo en entrar se rebasa.

## Comprobación

- Cifras y maña iguales con y sin aspecto elegido; fuera de rango, error; `rollAppearance` igual para nombres fijos.
- Servidor: crear con aspecto (y sin cambio después), 400 fuera de rango, cambio 200 y luego 409, 409 en bots, ajeno.
- Las opciones del editor están en rango y no hay dos con el mismo dibujo, de hombre y de mujer.
- e2e: crear con y sin personalizar, y el cambio único en la ficha. `ux-reviewer` a 360 px y en escritorio.
