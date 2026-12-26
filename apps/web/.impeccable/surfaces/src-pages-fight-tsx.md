---
version: 1
slug: "src-pages-fight-tsx"
primary_target: "src/pages/Fight.tsx"
related_targets: ["src/FightPlayer.tsx","src/EscenaCombate.tsx","src/FinCombate.tsx","src/FightLog.tsx"]
---

**Modo: Experience.** Mientras se ve, la escena manda y la interfaz se aparta; al acabar, la tarjeta final hace el trabajo de Persuade (visitante) u Operate (dueño).

- **Quién llega:** casi siempre alguien que no conoce el juego, desde un enlace compartido y en el móvil; o el dueño, justo después de buscar pelea. Es la superficie que más se comparte (Open Graph y `og.png`).
- **Qué tiene que entender:** quién pelea contra quién, qué pasa en cada golpe y quién gana, sin instrucciones. La repetición se cuenta sola (principio 2 de PRODUCT.md) y nunca finge: es el log guardado del motor, reproducible para siempre.
- **Al acabar:** al dueño, «Ganaste» o «Perdiste» con la cara de su peleón, la experiencia y dos botones, «Revancha» (solo si perdió) y «Buscar pelea», con hasta tres rivales más plegados en «Otros rivales» (decidido el 2026-12-25: a la vista, en tarjetas, el final se veía recargado); al visitante, «Gana X» y «¿Y tú?» dentro del mismo modal; a quien ya juega y mira una pelea ajena, «Buscar pelea» con el suyo. Compartir y «Ver otra vez» van como enlaces con texto, sin competir con el único botón rojo.
- **Interacción:** controles de reproducción (pausa, velocidad, ir al final) en la banda de madera pegada bajo el lienzo, con aspecto de controles y no de acciones del juego. Al llegar al final, el foco va al título de la tarjeta y la tarjeta entra en pantalla.
- **Encuadre** (decidido el 2026-12-25): en un teléfono en vertical, el 1v1 pone los bichos una fila por delante de su dueño (`Formacion`, `escala.ts`) y la escena se ve un 54 % más grande; con el teléfono tumbado, marcador, escena y controles llenan la pantalla justa, con la formación de siempre. Se descartó mover la cámara. Escritorio y 2v2 no cambian. Al girar, la pelea sigue por el mismo segundo.
- **La frase de cada golpe** (decidido por Kevin el 2026-12-25) va en un papel sobre el suelo de la escena, abajo y del lado de quien la hace: las cifras y los avisos salen siempre por encima de las cabezas. No va en el marcador, que se queda lo más bajo posible (vida, nivel y nombre), ni en la banda de los controles.
- **Marcador:** nombre y nivel, sin vida en cifras (decidido el 2026-12-25). El nivel es una medalla redonda junto al nombre, hacia el centro (pedido por Kevin el 2026-12-25): la silueta cambia en ocho escalones, del disco al sol (`medallaNivel.ts`), sin bronce, plata ni oro como rangos. Ni gasta una línea ni acorta la barra. El nombre va siempre en una línea: en el teléfono la letra se achica según su largo, hasta 13 px, y solo entonces se corta con «…». En el teléfono el título de la página es solo para el lector de pantalla: los nombres ya están en el marcador.
- **Sin escena** (`SinEscena`: el navegador no dibuja o no se pudo bajar el reproductor): el texto es el combate y sale abierto; del aparato quedan los nombres y «Resultado», sin barras de vida ni hueco. El modal no se abre solo, porque taparía el texto, y no ofrece «Ver otra vez».
- **Con movimiento reducido** la pelea espera parada y el botón dice «Ver la pelea»; «Seguir» es solo tras una pausa.
- **Restricciones:** escena de 1440×420 (504 de alto con los bichos delante) que en pantallas estrechas se recorta por los lados; `prefers-reduced-motion`; el combate en texto es la alternativa accesible y se mantiene. Textos del e2e: «Ir al final», «Se acabó en N turnos», «Ganó»/«Perdió».
- **Revancha** (decidida el 2026-12-15): recién perdida, es el rival propuesto, por delante de la gratis, que vuelve a salir después. En una pelea de otro día, botón secundario junto a «Buscar pelea» si quedan peleas y el rival está a tiro. Es una pelea normal: gasta una del día.
