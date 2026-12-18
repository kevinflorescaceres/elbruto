---
version: 1
slug: "src-pages-home-tsx"
primary_target: "src/pages/Home.tsx"
related_targets: ["src/CrearPeleon.tsx","src/EnlaceRecuperacion.tsx","src/Escenario.tsx"]
---

**Modo: Persuade** para quien llega sin peleón (portada y `/reclutar/:slug`). Con peleones propios y sin enlace de otro, la misma ruta es «Hoy en la calle», en modo **Operate**.

- **Quién llega:** en frío, desde un enlace y casi siempre en el móvil. Por un reclutamiento, llega por alguien concreto. El veterano vuelve a por sus peleas del día.
- **Acción y prueba:** poner un nombre y crear el peleón, sin registro ni instrucciones (principio 1 de PRODUCT.md). La prueba son los peleones en el escenario, sacados del motor como cualquier otro, y la voz de la portada («Pon un nombre y tendrás un peleón»).
- **Reclutamiento:** con un maestro válido, la cabecera dice «Te recluta X» y es él quien sale en el escenario. Si el enlace no vale (no existe, es un bot o es tuyo), un aviso lo dice y se puede crear igual: la página nunca promete una recompensa que el servidor no va a dar.
- **Estados:** nombre vacío o corto (Crear apagado), creando, nombre rechazado; recién creado, el enlace de recuperación se enseña **una sola vez** («Guarda este enlace»). Veterano: en «A pelear», a quien le toca y como mucho otro con algo que hacer, con enlace a «Mis peleones» (`/mis-peleones`), donde está la lista entera y «Crear otro». La tarjeta de cada peleón lleva «Mejora pendiente», «Buscar pelea» y cuántas peleas le quedan hoy, o cuándo vuelven; con el busto a la izquierda y todas del mismo alto, en el móvil y en el escritorio. Con muchos, se ven seis, luego doce y luego todos.
- **Restricciones:** textos del e2e («Nombre del peleón», «Crear», «Guarda este enlace»); nada de El Bruto en la portada (plan.md §11).
