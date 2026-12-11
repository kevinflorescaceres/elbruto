# Ordenar y buscar en «Mis peleones»

## Por qué

Quien juega con varios peleones veía la lista en orden de creación y sin búsqueda. Kevin quería las dos
cosas («un poco de todo»: encontrar uno, jugar el día y comparar), **integradas en la vista y sin
protagonismo**.

## Enfoques

- **Elegido: una línea discreta encima de la lista**: búsqueda a la izquierda y un `<select>` nativo
  «Ordenar por» a la derecha, todo en el cliente.
- Descartado: chips, uno por cada orden. Con seis órdenes pesan más y compiten con las tarjetas.
- Descartado: ordenar en el servidor. `/api/me` ya trae la lista entera.

## Diseño

- **Solo en la portada de quien ya juega** (`MisPeleones` con `principal`), y **a partir de 5
  peleones** (decisión de Claude; con menos estorba).
- **Búsqueda** por nombre, sin distinguir mayúsculas ni tildes. No se guarda.
- **Órdenes:** Por jugar (por defecto: primero la mejora pendiente, luego los que tienen más peleas
  hoy), Por nivel (con `xp` de desempate), Por nombre (`Intl.Collator('es')`), Por victorias, Por racha
  (las nulas siempre al final) y Por antigüedad (antes «Más recientes», que no se entendía). Como las
  opciones ya dicen «Por…», la etiqueta «Ordenar por» queda solo para el lector de pantalla.
- **Sentido:** un botón junto al desplegable invierte el orden. Lleva una flecha que gira y, en
  escritorio, el sentido escrito («Mayor a menor», «De la A a la Z», «Más antiguos primero»…). En el
  móvil queda solo la flecha, y el nombre accesible dice el sentido. Al cambiar de orden, vuelve al
  sentido natural. Al invertir se da la vuelta al criterio, no a la lista: los empates siguen por
  orden de creación, que es el índice en `/api/me`.
- El orden elegido se guarda en `localStorage` (`camorra:orden-peleones`, `nivel` o `nivel:inversa`), con un valor validado.
- **Cambio de comportamiento:** el orden por defecto pasa de creación a «Por jugar».
- **Sin resultados:** «Ninguno se llama así. Ver todos», y «Ver todos» devuelve el foco a la
  búsqueda. Una región `aria-live` oculta dice cuántos quedan, o que no queda ninguno.
- **Estilo, móvil primero:** campos sin fondo y con borde de 1 px en `--linea`. La base es la pantalla
  táctil: 44 px de alto, letra de 16 px (con menos, Safari acerca la página al enfocar), la flecha de
  invertir sin texto y todo en una fila. En el móvil (menos de 30rem) la búsqueda se recoge en una lupa de 44 px junto al orden: al
  tocarla se abre con el foco dentro y el orden baja a la fila siguiente. Se recoge al perder el foco
  solo si está vacía; con texto se queda abierta, para que se vea qué filtra.
  Desde 30rem aparece el campo, y desde 48rem el sentido escrito (antes no cabe en una fila). Con ratón (`pointer: fine`) los campos bajan a 34 px y a
  `--t-apoyo`, para no igualar a los botones de las tarjetas (46 px). La equis de borrar va en
  `--tinta-suave`, con una zona táctil mayor que el dibujo.

## Código

`apps/web/src/ordenPeleones.ts` (puro, con test), `apps/web/src/pages/Home.tsx` y `apps/web/src/styles.css`.
