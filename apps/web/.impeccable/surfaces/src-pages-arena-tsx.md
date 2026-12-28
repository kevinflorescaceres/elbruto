---
version: 1
slug: "src-pages-arena-tsx"
primary_target: "src/pages/Arena.tsx"
related_targets: []
---

**Modo: Operate.** Una decisión rápida: elegir no gasta nada, pelear sí.

- **Quién y cuándo:** el dueño, justo después de pulsar «Buscar pelea» en su ficha. Solo el dueño entra; a cualquier otro se le dice «Aquí no pintas nada» y se le devuelve a la ficha.
- **Tarea:** elegir un rival entre gente de nivel parecido. Sin aviso de que es definitivo: lo único que no se deshace es el botón, que nombra al rival. Cada rival es una tarjeta que se pulsa entera, con retrato y datos para comparar de un vistazo; al elegir uno, aparece abajo la confirmación fija «Pelear contra X».
- **Tres pestañas:** Rivales (de tu nivel), Bots y Gigantes (+2 o +3). El gigante no sale en las otras dos: en el carrusel había que pasar por toda la tanda para llegar a él.
- **Buscar por nombre:** entre todos los que puede atacar, gigantes incluidos. En escritorio el campo va siempre junto a las pestañas; en el móvil, tras una lupa junto al título, y ocupa el sitio de las pestañas para no quitarle alto a la tarjeta.
- **Más rivales:** la tanda siguiente se pide sola antes de llegar al final; «Mostrar más» queda para cuando falla.
- **En el móvil:** el mismo modal, centrado: la página de antes asoma alrededor, y «atrás», la equis o tocar fuera la devuelven con su scroll. Bajo el título, tu cara, tu nombre y tu nivel: con varios peleones no se recuerda con cuál se está buscando. Dentro, un carrusel de uno en uno, con el siguiente asomando. El centrado es el elegido, también al entrar; deslizar elige y «Pelear contra X», siempre a la vista, confirma. La última tarjeta es «Mostrar más». Qué es cada pestaña lo cuenta el «?» junto al título, en un modal. Mientras buscan, tarjetas con silueta de la misma medida y el botón apagado («Buscando…»); «+N niveles» y racha, en las esquinas izquierda y derecha de la tarjeta (en escritorio, las dos a la derecha: a la izquierda está el peleón), para que todas midan lo mismo. Tus cifras van en cada tarjeta, frente a las suyas; con la lista de Opciones, arriba.
- **En escritorio:** un modal ancho encima de la página desde la que se abre (portada, ficha, final del combate), sin cambiarla, con la misma dirección; «atrás», la equis, Esc o tocar fuera lo cierran y dejan donde estabas. Con el enlace directo va sobre la ficha. Dentro sigue la rejilla, sin nadie elegido de entrada; tus cifras y el botón de pelear van en el pie, siempre a la vista. La arena de otro se explica en el propio modal.
- **Éxito:** elegir en segundos y pasar al combate. La elección queda marcada (la tarjeta se hunde) antes de confirmar.
- **Estados:** buscando rivales, deslizando y peleando (la confirmación se desactiva) y error al buscar.
