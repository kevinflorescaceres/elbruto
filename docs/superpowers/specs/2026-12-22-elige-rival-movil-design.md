# «Elige rival» a pantalla completa en el móvil

> **Cambiado el 2026-12-22, tras probarlo Kevin:** ahora es un modal centrado, con tu peleón bajo el título. A pantalla completa sobraban unos 210 px en 390×844 y 104 px en 360×640, así que la razón para no dejar ver la página no se cumplía.

**Por qué:** en el móvil, «Buscar pelea» cambiaba de página y se perdía la de debajo (portada, ficha o final del combate), con su scroll. En escritorio ya se abre encima.

## Qué hace

- Móvil y escritorio comparten el modal. `ArenaPage` desaparece; la dirección `/b/:slug/arena` se queda, porque es lo que hace que «atrás» cierre el modal y que recargar lo reabra.
- En el móvil ocupa toda la pantalla: título, «?» y equis; pestañas; carrusel; y el botón de pelear en el pie, siempre a la vista.
- Se cierra con la equis, Esc o «atrás», y deja la página de antes sin volver a montarla.
- Con el enlace directo o una recarga sin fondo, debajo va la ficha.
- Con el carrusel apagado en Opciones sigue la lista: tus cifras arriba y nadie elegido de entrada.
- Tapada del todo, la escena de la ficha se pausa. La de la portada solo la ve quien aún no tiene peleón, y la del combate ya está parada cuando sale el modal del final. En escritorio se ven detrás y siguen.

## Opciones

- **Modal a pantalla completa (elegida, aprobada por Kevin el 2026-12-21):** un solo camino para las dos formas.
- **Hoja que deja ver la página:** le quita alto a la tarjeta, que en 360×640 va justa.
- **Seguir como página y restaurar el scroll:** la de debajo se volvería a montar y a pedir sus datos.

## Coste y límites

- Entrar directo a `/arena` en el móvil también carga la ficha.
- El gesto «atrás» de un Android real se prueba a mano.
- Fuera: el 2v2, y cambios en la tarjeta del rival o en las pestañas.
