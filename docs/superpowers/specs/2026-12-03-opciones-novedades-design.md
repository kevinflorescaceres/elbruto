# Opciones, modal de novedades y privacidad

Fecha: 2026-12-03. Diseño corto, aprobado por Kevin en conversación.

## Por qué

Kevin quiere contarle a todo el que entra en qué está el juego, sin agobiar: un modal con las novedades que ese
navegador no ha visto, desactivable desde una página de Opciones que funcione sin cuenta. De paso, dejar el aviso
de privacidad completo y honesto (Ley 21.719 en vigor).

## Objetivos

1. **Modal de novedades** al entrar en cualquier página salvo el combate (`/fight/:id`) y `/novedades`.
   - Sale solo si hay una entrada no vista por este navegador (misma marca que el punto de la barra:
     `camorra:novedades-vista`, que guarda la fecha de la última vista).
   - Contenido: las entradas con `fecha > vista`, como mucho 3, más un enlace a `/novedades` si hay más.
     Primera visita (`vista === null`): solo la última entrada.
   - Al cerrarlo (botón, Escape o el enlace a /novedades) se llama a `marcarVista()`: deja de salir y se apaga el punto.
   - `<dialog>` nativo con `showModal()`.
2. **Página `/opciones`**, sin cuenta, enlazada en el pie junto a «Condiciones y privacidad». Un checkbox:
   «Mostrar las novedades al entrar» (marcado por defecto). Se guarda en `localStorage`
   (`camorra:opciones`, JSON). Desmarcado: el modal no sale nunca; el punto de la barra sigue igual.
3. **Fuentes propias**: Alegreya (700, 800) y Alegreya Sans (400, 500, 700) servidas desde Camorra
   (`@fontsource`), fuera los `<link>` a Google en `index.html`.
4. **Aviso de privacidad** (`Legal.tsx`) reescrito en «Qué guardamos»: la cookie de sesión; lo que guarda el
   navegador (`localStorage`: opciones, novedad vista, aviso de «Opina» visto, enlaces de recuperación pendientes),
   que no sale del navegador salvo lo que el jugador envía; Cloudflare como proxy (ve IP y peticiones); Resend
   (ya estaba). Sin Google.

## No objetivos

- Sin banner de cookies: solo hay almacenamiento estrictamente necesario o pedido por el jugador.
- Opciones no se sincronizan con la cuenta.
- El sonido no entra; Opciones queda lista para alojarlo.

## Enfoques considerados

- Modal dentro de `Pagina` con prop `sinNovedades` (elegido) frente a componente en la raíz del router que
  excluye por URL (excepciones lejos de su página, fáciles de olvidar).
- Fuentes propias (elegido) frente a declarar Google Fonts en el aviso.

## Restricciones del repo

- Página nueva = ruta en `main.tsx` **y** en `RUTAS` de `apps/server/src/web.ts` (`web.test.ts` lo cruza).
- Estilos en `styles.css`; si aparece un patrón visual nuevo (el modal), reflejarlo en `apps/web/DESIGN.md` y
  `.impeccable/design-full.md`.
- `og.png` se sigue rasterizando con las fuentes de Google en la herramienta (no es la web): no cambia.
- La lógica de qué entradas mostrar es pura y va en `novedades.ts`, con tests, como el resto del archivo.

## Lo que queda al implementador

- Texto exacto del aviso y del modal (título, botón de cerrar), en español con tildes.
- Si la CSP del servidor (`cabeceras`) cita `fonts.googleapis.com`/`fonts.gstatic.com`, quitarlo.
