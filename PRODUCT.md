# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Amigos y conocidos que se pasan enlaces. Llegan por un enlace de reclutamiento
(`/reclutar/:slug`), por la repetición de un combate (`/fight/:id`) o por la ficha de un
peleón (`/b/:name`). Crean un peleón, gastan sus peleas del día, suben de nivel y se pican
entre ellos. Son partidas cortas, muchas veces desde el móvil y al abrir un enlace.

## Product Purpose

Camorra es un juego web multijugador asíncrono de peleas automáticas. Con solo un nombre
tienes un peleón: las estadísticas salen del nombre y la cara también, si no la eliges. Lo mandas a pelear contra
peleones de otros jugadores o bots de nivel parecido, ves el combate animado, subes de
nivel y eliges una de dos mejoras (arma, maña, bicho o estadística).

Ambición: un lanzamiento público pequeño. Está abierto a cualquiera, y el éxito es que la
gente vuelva cada día a gastar sus peleas y comparta combates y reclutamientos.

## Positioning

- Sin registro: un nombre basta. La identidad es una cookie de guardián, con un enlace de
  recuperación que se enseña una sola vez.
- El nombre es el personaje: las estadísticas salen de él de forma determinista, y el aspecto también, salvo que
  se elija. Se elige al crearlo o, una sola vez, después; no cambia cómo pelea.
- Cada combate se simula entero en el servidor y se guarda con su semilla, su log y la
  versión del motor. Cualquier combate se puede volver a ver por un enlace público, para
  siempre.
- El crecimiento es social: cada recluta da al maestro una pelea diaria más.

## Operating Context

- Rutina diaria: hay un límite de peleas por día, y la ficha enseña una cuenta atrás hasta
  la próxima tanda.
- Bucle: crear → buscar pelea → ver la repetición → subir de nivel y elegir mejora →
  ranking.
- Se comparten tres cosas: la repetición de un combate (con metadatos Open Graph y
  `og.png`), la ficha del peleón y el enlace de reclutamiento.
- Llegada en frío: casi todo el mundo aterriza en una página pública desde un enlace, no en
  la portada.

## Capabilities and Constraints

- Hecho: crear peleón, combates contra rivales de nivel parecido, peleas diarias, XP y
  subida de nivel con dos opciones (un arma se enseña ya en la mano del peleón), historial,
  repetición animada (PixiJS, escena de 1440 × 420 que se recorta por los lados en pantallas
  estrechas), registro del combate en texto, ranking (sin bots), pupilos, reportar un peleón,
  página legal. Compartir un combate o el enlace de reclutamiento abre el menú del móvil o
  copia en escritorio.
- Por hacer: torneos diarios por nivel y sonido.
- Español en toda la interfaz, con tildes. No hay sistema de traducción.
- Términos del juego: peleón, maña (habilidad), bicho (mascota), guardián, pupilo,
  maestro, reclutar.
- El servidor no decide nada: todas las reglas viven en `@camorra/engine`. El cliente solo
  reproduce el log.
- Los textos del e2e son contrato (ver `ARTE-Y-TOKENS.md`, «Cuidado con esto»).
- El rate limit vive en la memoria de cada máquina. Basta para la escala prevista.
- Sin decidir: el registro de marca de «Camorra» (`plan.md` §11, `docs/MARCAS.md`). El contacto de la
  página legal es `camorra@florescaceres.cl`, un reenvío sin servidor de correo.

## Brand Commitments

- Nombre: **Camorra**, a falta de verificar la marca. La palabra también nombra a la mafia
  napolitana; se usa en su sentido corriente («buscar camorra»).
- Voz: castellano coloquial, socarrón y seco, que tutea. Ejemplo de la portada: «Pon un
  nombre y tendrás un peleón. Lo demás lo deciden él y la mala suerte.»
- Contenido original obligatorio (`plan.md` §11, no negociable). Las mecánicas se inspiran
  en El Bruto, pero no se usan su nombre, arte, textos, sonidos, nombres de armas, mañas o
  bichos, ni su composición de pantalla, paleta o diseño de personaje. Nada de «El Bruto»,
  «La Brute» ni «MyBrute» en la interfaz, el dominio o los metadatos.
- Fuentes solo con licencia web verificada y anotada en `CREDITS.md`.

## Evidence on Hand

- Arte vectorial original del peleón, las armas y los bichos en `apps/web/src/art/`.
- Catálogo propio de armas, mañas y bichos en `packages/engine/src/catalog.ts` (la cuenta, ahí: cambia).
- 240 bots de seed, así que el ranking y el emparejamiento nunca están vacíos.
- `apps/web/public/og.png`, la imagen para compartir.
- No hay usuarios reales, testimonios, cifras de uso ni prensa. No inventarlos.

## Product Principles

1. **Del enlace al combate en segundos.** Quien llega desde un enlace entiende qué ve y
   puede crear su peleón sin registrarse ni leer instrucciones.
2. **El combate es lo que se comparte.** La repetición tiene que contarse sola a quien no
   conoce el juego.
3. **El azar es honesto.** Todo sale del motor, es determinista y se puede volver a ver.
   La interfaz nunca finge un resultado.
4. **Una visita diaria corta.** El bucle de peleas del día y mejora se cierra en pocos
   minutos y deja una razón para volver mañana.
5. **Original o nada.** Ante la duda de si algo se parece al juego que lo inspiró, se
   cambia.

## Accessibility & Inclusion

Sin norma formal. Se aplican las buenas prácticas razonables: contraste legible, uso con
teclado, etiquetas en los controles y respeto de `prefers-reduced-motion`. El registro del
combate en texto ya existe y se mantiene como alternativa a la animación.
