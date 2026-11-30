---
version: 1
slug: "src-pages-novedades-tsx"
primary_target: "src/pages/Novedades.tsx"
related_targets: ["src/novedades.ts"]
---

**Modo: Read.** Lo que cambió en cada despliegue, contado para el jugador.

- **Fuente única:** `apps/web/src/novedades.ts`. La página la pinta y el mismo texto sale como release de GitHub; la entrada más nueva va primero y la fecha la identifica.
- **Lectura:** por despliegue, puntos cortos marcados como Nuevo, Cambio o Arreglo, en la voz del juego y sin jerga técnica.
- **El punto:** el punto de oro junto a «Novedades» en la barra se apaga al verlas y no vuelve hasta la siguiente entrada (lo cubre el e2e).
