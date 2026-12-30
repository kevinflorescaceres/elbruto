# CLAUDE.md — apps/web (frontend)

- `src/api.ts` es el unico sitio que habla con el servidor, y **valida cada respuesta**
  con los esquemas de `shared`. No hacer `fetch` suelto desde un componente.
- Los nombres de armas, mañas y bichos salen de `@camorra/engine` (`getWeapon`,
  `getSkill`, `getPet`). No duplicar tablas de nombres en la web.
- `src/fightLines.ts` es puro y no depende de React: convierte el log en lineas de
  texto. La Fase 4 reutiliza ese mismo recorrido para la linea de tiempo de PixiJS.
- **Página nueva = ruta en dos sitios.** Cada `<Route>` de `src/main.tsx` necesita su patrón en `RUTAS`
  (`apps/server/src/web.ts`), con el fichero de su página. Sin él la página se pinta igual, pero el servidor
  responde 404 y la dan por rota las vistas previas, los buscadores y los monitores (le pasó a `/glosario`).
  `web.test.ts` cruza las dos listas y falla si falta una; las rutas `/dev/` quedan fuera a propósito.
- **«Cómo se juega» es el instructivo y va aparte de las novedades.** Si cambia un comportamiento que ahí se cuenta, o
  que un jugador necesita saber, se corrige `pages/ComoSeJuega.tsx` en el mismo cambio, sin esperar a las novedades.
- **Cada página, menos la portada, va en su trozo con `paginaAparte`** (`src/pagina.tsx`), no con `lazy` a
  secas: entrando directo, `lazy` pasa por la pantalla de espera y la página tarda unos 300 ms más.
- **Explicar algo en una frase:** `PistaToque` (un sello, una cifra) o `Ayuda` (un «?»), de `PistaToque.tsx`: se abren al
  tocar, sin JS propio. Nunca dentro de un enlace, un `<label>` u otro botón. Varias reglas, en un modal; lo que frena o
  compromete al jugador, siempre a la vista.
- **Mantenimiento:** un 503 sin JSON es la página de kamal-proxy, y `api.ts` lo apunta (`mantenimiento.ts`); los 503 de la
  app llevan `error`. Una llamada que no pase por `call` no lo nota.
- Estilos: un `styles.css` y ya. Sin framework de CSS.
- **Diseño con `/impeccable`.** Su proyecto es `apps/web`: desde la raíz, pásale `--target` con un archivo de
  ahí (`impeccable context --target apps/web/src/pages/Fight.tsx`), o preguntará qué app usar. Lee el
  `PRODUCT.md` de la raíz y **`apps/web/DESIGN.md`, el sistema visual**: si cambias un color de
  `packages/shared/src/tokens.ts`/`styles.css`, cámbialo también ahí (`tokens.test.ts` falla si no).
  `DESIGN.md` es un mapa compacto (`impeccable design-compact`); el sistema completo está en
  `apps/web/.impeccable/design-full.md`, que también se versiona: un cambio de sistema va en los dos, y el
  frontmatter tiene que ser idéntico (`tokens.test.ts`). `PRODUCT.md` y `DESIGN.md` se versionan;
  de `.impeccable/` solo se versionan `design-full.md`, `surfaces/` (los briefs de cada pantalla) y `config.json`:
  el resto es estado local (ver `.gitignore`). Impeccable decide la dirección; `ux-reviewer` comprueba en el navegador.
- **Hay dos `.impeccable/config.json`** y manda el de la carpeta desde donde se lanza: el de la raíz es el del
  hook (sesión abierta en la raíz) y el de `apps/web`, el del detector lanzado desde ahí. Una excepción va en los dos.
- **`/dev/combate/:semilla`** (solo con `pnpm dev`, fuera del build): un combate de nivel 10-30 simulado
  en el navegador y pintado con la pantalla de combate de verdad. La base local solo tiene peleones
  de nivel 1 a puños; es la forma de ver mañas, armas rotas, rótulos y resúmenes sin desplegar. Con `?modo=2v2`, un 2v2
  de nivel 3-27 (`VistaDuo`), con el marcador de cuatro barras.
