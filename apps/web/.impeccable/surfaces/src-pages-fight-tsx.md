---
version: 1
slug: "src-pages-fight-tsx"
primary_target: "src/pages/Fight.tsx"
related_targets: ["src/FightPlayer.tsx","src/EscenaCombate.tsx","src/FinCombate.tsx","src/FightLog.tsx"]
---

**Modo: Experience.** Mientras se ve, la escena manda y la interfaz se aparta; al acabar, la tarjeta final hace el trabajo de Persuade (visitante) u Operate (dueño).

- **Quién llega:** casi siempre alguien que no conoce el juego, desde un enlace compartido y en el móvil; o el dueño, justo después de buscar pelea. Es la superficie que más se comparte (Open Graph y `og.png`).
- **Qué tiene que entender:** quién pelea contra quién, qué pasa en cada golpe y quién gana, sin instrucciones. La repetición se cuenta sola (principio 2 de PRODUCT.md) y nunca finge: es el log guardado del motor, reproducible para siempre.
- **Al acabar:** al dueño, «Ganaste» o «Perdiste» y la vuelta al bucle (Buscar pelea); al visitante, «Gana X» y «¿Y tú?» dentro de la misma tarjeta final. Compartir, «Ver otra vez» y «Ver el combate en texto» van en una fila terciaria, sin competir con la acción principal.
- **Interacción:** controles de reproducción (pausa, velocidad, ir al final) en la banda de madera pegada bajo el lienzo, con aspecto de controles y no de acciones del juego. Al llegar al final, el foco va al título de la tarjeta y la tarjeta entra en pantalla.
- **Restricciones:** escena de 1440×420 que en pantallas estrechas se recorta por los lados; `prefers-reduced-motion`; el combate en texto es la alternativa accesible y se mantiene. Textos del e2e: «Ir al final», «Se acabó en N turnos», «Ganó»/«Perdió».
- **Revancha** (decidida el 2026-12-15): botón secundario junto a «Buscar pelea» si quedan peleas y el rival está a tiro. Es una pelea normal: gasta una del día.
