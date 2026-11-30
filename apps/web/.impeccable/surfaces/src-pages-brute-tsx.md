---
version: 1
slug: "src-pages-brute-tsx"
primary_target: "src/pages/Brute.tsx"
related_targets: []
---

**Modo: Operate.** Es el panel de juego del dueño. El visitante la ve en lectura, con un bloque para crear su peleón que nunca compite con las acciones del dueño.

- **Dueño:** viene a jugar su visita diaria. Lo primero es lo accionable: «Elegir mejora» si hay subida pendiente y «Buscar pelea» con las que le quedan. Después, su progreso: vida, estadísticas (con «¿Qué hace cada cifra?»), experiencia, armas, mañas y bichos, el historial con «Ganó»/«Perdió» y «Recluta gente» con su enlace.
- **Visitante:** llega desde un enlace o el ranking. Ve la misma ficha y, en lugar de las acciones del dueño, «¿Y tú?» para crear la suya. Puede denunciar el nombre; el dueño no ve esa opción.
- **Estados:** el peleón no existe (Nadie en el escenario), todavía no ha peleado, sin mañas o sin bichos («Ninguna», «Ninguno»), denuncia recibida, cargando.
- **Pendiente (ARTE-Y-TOKENS.md §2.5):** en el móvil, retrato pequeño junto al nombre y el botón de pelea fijo abajo, fuera de lo que hace scroll. Hoy el retrato va grande dentro de la tarjeta.
- **Restricciones:** «Retrato del peleón» y «Buscar pelea» son textos del e2e; los nombres de armas, mañas y bichos salen del motor.
