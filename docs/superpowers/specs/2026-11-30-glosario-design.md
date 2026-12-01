# Glosario y resumen de armas y bichos en la ficha

## Por qué

No hay ningún sitio donde ver qué hace un arma o un bicho que ya tienes. En la ficha salen
como chapitas con el nombre y nada más; solo la pantalla de subir de nivel las describe, y
solo cuando te las ofrece. Las mañas sí llevan su frase en la ficha.

## Objetivos

1. **Ficha (`Brute.tsx`)**: armas y bichos se muestran como las mañas, con la chapita y su
   línea de resumen al lado (`describeWeapon`, y un `describePet` nuevo).
2. **Glosario (`/glosario`)**: una página pública con cada arma, maña y bicho del catálogo,
   su resumen y sus cifras.
3. **Las chapitas de la ficha enlazan a su entrada**: `/glosario#arma-<id>`,
   `#mana-<id>`, `#bicho-<id>`.

## No objetivos

- Popups o popovers.
- Hacer tocables los rótulos del combate en PixiJS.
- Tocar los números del catálogo.

## Anti-objetivos

- Una tabla de nombres o cifras duplicada en la web. Todo sale de `WEAPONS`, `SKILLS` y
  `PETS` del motor, y si cambia un número cambia el glosario.
- Fórmulas de juego en la web. El glosario enseña los campos del catálogo; no calcula
  daño efectivo ni probabilidades finales.

## Enfoques

- **A. Línea al lado y chapita enlazada al glosario (elegido).** Resumen siempre a la vista,
  detalle a un toque y sin problemas de foco ni de móvil.
- B. Popup en la chapita con la línea y un enlace al glosario. Esconde el resumen y obliga
  a un popover accesible.
- C. Solo el glosario. Para saber qué hace tu arma tendrías que salir de la ficha.

## Diseño

**Resumen en la ficha.** Un componente al estilo de `Manas` (chapita y `.apagado` con la
frase) para las tres listas. Las chapitas pasan a ser `<Link>`. Los textos vacíos
(«Solo los puños», «Ninguno», «Ninguna») se quedan como están.

**`describePet(pet)`** en `skillText.ts`, en la línea de `describeWeapon`: vida, daño y ritmo
(reutilizando `ritmo()`) y lo que cuesta de aguante al dueño. Con su test.

**Página `/glosario`.** Tres secciones: Armas, Mañas y Bichos, cada una en el orden del
catálogo. Cada entrada tiene un `id` de ancla, el nombre, la línea de resumen y una lista
de cifras con nombres que entienda el jugador:

- Arma: categoría, daño, `% de la fuerza` que suma, ritmo (palabra y número), encadenar
  (`comboRate`%), precisión extra (`accuracyBonus`), se lanza o no, lanzamientos (`stock`)
  y rotura (`breakChance`% por golpe). `reach` no sale porque solo afecta a la animación.
- Maña: pasiva o activa, y `describeSkill`.
- Bicho: vida, daño, precisión extra, ritmo, reflejos (`agility`) y coste de aguante.

Al entrar con un hash, la entrada correspondiente se resalta (clase calculada del hash del router: `:target` no se entera de un `pushState`) y queda a la vista.
El enlace «Glosario» va en el pie de la portada y bajo el equipo de la ficha (en la barra superior le añadía una fila en el móvil).

## Lo que decide quien lo construya

- Si los puños (`FISTS`) salen como primera entrada de armas. Mi propuesta es que sí, como
  referencia de la que parten todas.
- La maquetación concreta (lista de definiciones o tabla), siguiendo `apps/web/DESIGN.md` y
  con `/impeccable` para la dirección visual.
- Los rótulos exactos de cada cifra, en español correcto y con tildes.

## Restricciones

- Los bichos están cambiando en el PR #26, todavía abierto. Este trabajo va en **un PR aparte**,
  con rama desde `main`, y se sube el 2026-12-01. El glosario lee `PETS`, así que no le afecta,
  pero si #26 cambia el tipo `Pet`, `describePet` se ajusta al rebasar.
- Estilos en `styles.css`, sin framework de CSS. Si aparece un color nuevo, va también en
  `DESIGN.md`.
