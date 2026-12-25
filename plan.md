# PLAN.md — Juego de peleas automáticas inspirado en El Bruto
> Nombre: **Camorra**. Pendiente de verificar contra el registro de marcas antes de publicar.
> Ojo: "Camorra" es tambien el nombre de la mafia napolitana. En espanol es palabra corriente
> ("buscar camorra"), pero la asociacion existe.
> Mecánicas inspiradas en El Bruto (Motion Twin). **No usar** su nombre, arte, textos ni sonidos: todo el contenido visual y textual debe ser original.

## 1. Visión

Juego web multijugador asíncrono. Creas un luchador solo con un nombre y lo mandas a pelear contra luchadores de otros jugadores. Los combates son automáticos y se ven como una animación. Al ganar experiencia subes de nivel y eliges entre dos mejoras (arma, habilidad, mascota o estadística).

### Alcance del MVP

- Crear luchador por nombre, sin registro. Acceso por URL y cookie.
- Apariencia y estadísticas iniciales generadas a partir del nombre.
- Combates automáticos contra luchadores de nivel similar (de otros jugadores o bots).
- Límite de peleas diarias.
- Experiencia, subida de nivel y elección entre 2 mejoras.
- Historial de combates y repetición de cualquier combate por enlace público.
- Estilo visual vectorial tipo cartoon.

### Fuera del MVP (fases futuras)

- Torneos diarios.
- Sonido y música.

---

## 2. Principio técnico central

**El combate se simula completo en el servidor y el cliente solo lo reproduce.**

- `simulate(fighterA, fighterB, seed)` es una función pura y determinista que devuelve el ganador y una lista de eventos.
- El servidor guarda la semilla, las copias ("snapshots") de ambos luchadores, la versión del motor y el log de eventos.
- El cliente recibe el log y lo anima. Nunca decide nada del resultado.
- Reglas del motor:
  - Prohibido `Math.random()`, `Date` o cualquier fuente no determinista. Usar un PRNG con semilla (p. ej. `mulberry32` o `sfc32`).
  - Usar enteros o redondeo explícito en todos los cálculos para evitar diferencias de coma flotante.
  - Sin dependencias externas y sin I/O.
  - Exportar `ENGINE_VERSION`. Si cambian las reglas, se incrementa, y los combates antiguos se siguen mostrando con su log guardado.

---

## 3. Stack

| Capa                 | Tecnología                                                         |
| -------------------- | ------------------------------------------------------------------ |
| Lenguaje             | TypeScript (strict) en todo el proyecto                            |
| Monorepo             | pnpm workspaces                                                    |
| Motor de combate     | `packages/engine`, TS puro, sin dependencias                       |
| Esquemas compartidos | `packages/shared` con Zod (DTOs de la API, tipos de eventos)       |
| Backend              | Node 22 + Fastify                                                  |
| Base de datos        | PostgreSQL 16 + Prisma                                             |
| Frontend             | Vite + React + React Router + TanStack Query                       |
| Render del combate   | PixiJS v8 (canvas/WebGL) + GSAP para las líneas de tiempo          |
| Tests                | Vitest (motor y backend), Playwright (flujo principal, fase final) |
| Calidad              | ESLint + Prettier, CI con GitHub Actions                           |
| Local                | Docker Compose para PostgreSQL                                     |

### Estructura

```
/
├── apps/
│   ├── server/        # Fastify + Prisma
│   └── web/           # React + PixiJS
├── packages/
│   ├── engine/        # simulate(), PRNG, catálogo, reglas
│   └── shared/        # esquemas Zod, tipos de eventos y DTOs
├── docker-compose.yml
├── PLAN.md
└── CLAUDE.md
```

---

## 4. Identidad: anónima, con cuenta opcional

- **Guardián (Keeper):** usuario anónimo. Al entrar por primera vez se crea uno y se guarda su token en una cookie `httpOnly`, `secure`, `sameSite=lax`. En producción se llama `__Host-camorra` (sin `Domain`: ningún subdominio puede pisarla); las de antes, `camorra`, se pasan solas al nombre nuevo.
- Cada luchador pertenece a un guardián. Un navegador puede tener varios luchadores.
- Al crear un luchador se genera también un **enlace de recuperación** (`/claim/:token`). Se muestra una sola vez con el aviso de guardarlo. Abrirlo enseña el luchador; traerlo es un botón. Al traerlo, el enlace cambia (el viejo deja de valer) y el nuevo se enseña una vez. Un luchador que está en una cuenta no sale de ella con su enlace. La página saca el token de la barra al abrirse (`/claim`, `/entrar`).
- En la base de datos se guardan solo los **hashes** de los tokens (SHA-256), nunca el valor en claro.
- **Cuenta opcional** (correo + contraseña): crearla manda un enlace de confirmación al correo, y al abrirlo el guardián que la pidió pasa a ser cuenta, con sus peleones. Hasta entonces la cuenta no existe. La cookie apunta a una `Session`: una cuenta puede estar abierta en varios dispositivos.
- **Entrar** con contraseña o con un **enlace de acceso** por correo (`/entrar/:token`, 30 minutos, un solo uso, se confirma con un botón). Antes de entrar con un enlace se ve a qué correo lleva. Los peleones del guardián anónimo de ese navegador pasan a la cuenta **solo si se marca** la casilla; si no, se quedan en su guardián y vuelven con su enlace de recuperación.
- **Cerrar sesión** borra la sesión de ese dispositivo y los enlaces de recuperación guardados en el navegador. **Cambiar la contraseña** pide la actual (salvo en los 15 minutos tras entrar con un enlace, que es como se recupera una olvidada) y cierra las demás sesiones. Tras 10 contraseñas malas, ese correo no admite contraseña durante 15 minutos (en memoria, por correo exista o no la cuenta). Como mucho 5 enlaces vivos por dirección y uno por minuto.
- Con cuenta, pelear no exige haber guardado el enlace de recuperación.
- Los correos salen por Resend (`RESEND_API_KEY`, `MAIL_FROM`). Sin clave, en desarrollo el enlace va al log y en producción pedirlo responde 503.
- Páginas públicas: perfil de cualquier luchador (`/b/:name`) y repetición de combates (`/fight/:id`).
- Acciones de dueño (pelear, subir de nivel) requieren que el guardián de la cookie sea el dueño.
- Anti-abuso: rate limit por IP en creación de luchadores y en endpoints de escritura (`@fastify/rate-limit`).
- **Rate limit en memoria** por máquina (basta para la escala prevista; ver `CLAUDE.md` §196).

---

## 5. Modelo de datos (Prisma)

```
Keeper
  id, tokenHash (unique), createdAt

Brute
  id
  name            # único, sin distinguir mayúsculas; guardar también slug normalizado
  slug (unique)
  keeperId
  claimTokenHash (unique)
  level, xp
  endurance, strength, agility, speed
  weapons   String[]   # ids del catálogo
  skills    String[]
  pets      String[]
  appearance Json      # derivada del nombre, guardada para no depender de cambios futuros
  wins, losses
  fightsToday, lastFightDay (Date)
  isBot Boolean
  createdAt

LevelUpChoice
  id, bruteId (unique), level, options Json  # exactamente 2 opciones pendientes

Fight
  id
  bruteAId, bruteBId, winnerId
  seed, engineVersion
  snapshotA Json, snapshotB Json
  log Json
  createdAt
```

- Los catálogos de armas, habilidades y mascotas viven en código (`packages/engine`), no en la base de datos.
- Índices: `Brute(level)` para buscar oponentes, `Fight(bruteAId, createdAt)` y `Fight(bruteBId, createdAt)` para el historial.

---

## 6. Reglas del juego (valores iniciales, se ajustan con el script de balance)

### Creación

- La semilla del luchador es un hash del slug.
- **Semilla por campo** en `Appearance`: cada campo (`brow`, `mouth`, `beard`, `mark`, `clothColor2`) deriva de su propio hash del slug (`hashString(slug + ':' + campo)`), independiente del orden de consumo del PRNG. Los peleones existentes obtienen sus campos nuevos calculados desde su slug al pintarlos; se persiste la próxima vez que se escriba el peleón. Ver `packages/engine/src/brute.ts:31` y `ARTE-Y-TOKENS.md` §1.3.
- Estadísticas iniciales: `endurance`, `strength`, `agility` y `speed` repartiendo 12 puntos, con mínimo 2 en cada una, usando el PRNG.
- Vida máxima: `floor(30 + endurance * 6 + level * 3)`. El término por nivel sube la vida en paralelo al daño, para que el combate no se acorte al subir de nivel.
- Empieza con 1 habilidad aleatoria. Nunca arma ni mascota: a nivel 1 se pelea a mano limpia y las armas llegan al subir de nivel.

### Progresión

- XP según el nivel del rival (`xpPorPelea`). Victoria: +2 contra uno de nivel −1, +3 contra el mismo, +4 contra +1 y +5 contra gigantes (+2 y +3). Derrota: +2, o +1 contra uno de nivel −1. Solo gana XP quien ataca; el récord se apunta a los dos. _(Hasta el 2026-12-24 era +2 al ganar y +1 al perder, y atacar al de −1, que se gana un 63-75 %, rendía más que nada: los jugadores lo hacían a propósito.)_
- Rival del día (de tu nivel o +1; si no hay, cualquiera de tu rango): la primera pelea del día contra él no gasta
  pelea del día y perderla da +1 XP de más (`xpExtraRivalDelDia`). Si el peleón sube de nivel antes de usarla, le toca otro rival. Es la ayuda de quien pierde mucho, que no depende de a quién ataca (2026-12-21).
- XP para subir, por tramos: 5 en el nivel 1, 15 en el 2, 20 del 3 al 5, `2N + 10` del 6 al 9 y `2N + 9` desde el 10. Una pelea sube como mucho un nivel; el sobrante queda para la siguiente. _(Ajustado el 2026-11-28: con `level * 5` el nivel 21 pedía unos 117 días de juego, y pasó a unos 67. El 2026-12-24, con la XP según el rival, bajó a entre 36 y 47 estimados, y los niveles 2 y 3 subieron de 10 y 15 a 15 y 20.)_
- Al subir de nivel se ofrecen 2 opciones distintas. **La primera es siempre de estadística**, para no obligar a llevarse un arma o un bicho que no se quiere.
- Opción de estadística: **+3 a una**, o **+2 y +1** repartidos entre dos.
- La segunda opción se sortea ponderada: arma 35%, habilidad 35%, mascota 10%, estadística 20%. Con tres armas o más, el peso de "arma" baja a 17: cada una es una elección justa, pero quien las coge todas gasta en armas los niveles que otros gastan en puntos o mañas.
- Aparte de la mejora, a nivel 3 toca un arma por sorpresa y a nivel 5 se elige una de dos (`combate.md` §4.7).
- No se ofrece nada que el luchador ya tenga. Con una elección pendiente no se puede pelear.
- Peleas diarias: 6. El reinicio ocurre a medianoche según `GAME_TIMEZONE`.

### Oponentes

- Mostrar tandas de 6 luchadores al azar, excluyendo los propios, en tres pestañas: **Rivales** (`level ± 1`, gente antes que bots), **Bots** (`level ± 1`) y **Gigantes** (`level + 2` a `level + 3`, gente antes que bots). _(Desde el 2026-12-19; antes el gigante ocupaba el último hueco de la tanda.)_
- Se puede atacar de `level - 1` a `level + 3` (`puedeAtacar` en `packages/engine/src/emparejamiento.ts`). Solo se abre hacia arriba: nadie pega a quien va dos niveles por detrás.
- Si no hay suficientes, completar con bots (`isBot = true`) del script de seed, niveles 1 a 30.
- **El seed es correctivo, no solo idempotente:** al cambiar las reglas del motor hay que volver a correrlo, o los bots se quedan congelados en las reglas del día que se sembraron y el juego se descalibra sin que se note.

### Combate

Las reglas las fija `COMBATE.md`, que manda sobre esta sección donde haya conflicto. Resumen de lo implementado (ENGINE_VERSION 6):

- Participantes: los dos luchadores y sus mascotas. El combate termina solo cuando un **luchador** llega a 0.
- **Iniciativa:** actúa quien tenga menor tiempo de próxima acción. Tras actuar suma `round(weapon.interval * 100 / (10 + speed))`, con un **±18% de azar**. Sin ese azar, dos luchadores iguales alternan en lockstep y nunca encadenan dos acciones seguidas.
- Cada luchador entra empuñando **su mejor arma contra ese rival** (mayor daño esperado por unidad de tiempo), no una al azar.
- **Acción**, por pesos: atacar 60, sacar otra arma 12, lanzar 12, habilidad activa 18. Lo imposible pasa a 0.
- **Objetivo:** el luchador rival (peso 5) o una de sus mascotas vivas (peso 1 cada una).

**Resolución, en este orden:**

1. **Esquiva:** `clamp(17 + defender.agility * 3 - weapon.accuracyBonus, 5, 36)` por ciento. Si esquiva, el defensor puede **contraatacar**: su probabilidad de contra, más 25 si empuña un arma larga _(motor 8: más la parte de los reflejos, `clamp(5 + 2 · (agilidad propia − la del atacante), 0, 20)`, solo entre peleones; ver `combate.md` §4.6)_. El contraataque no encadena.
2. **Bloqueo:** solo si el defensor tiene habilidad de bloqueo (pasiva **Mano Zurda**: 15%) _(motor 8: entre peleones se suma `clamp(fuerza propia − la del atacante, 0, 10)`; ver `combate.md` §4.6)_.
3. **Daño:** `weapon.damage + aporte * strengthScale / 100`, con variación ±20% y truncado al final. El `aporte` es la fuerza, salvo en las arrojadizas, donde es `agility * 0.7 + strength * 0.3`. Se resta la armadura del defensor en cada impacto _(Ajustado en motor 5: antes solo en el primero)_, salvo con arma **pesada**, que la ignora. Mínimo 1.
4. **Combos:** tras un impacto, se tira `clamp(weapon.comboRate + agility * 3, 0, 45)`. Hasta **3 impactos** por acción, y cada uno hace el **70% del anterior** (del impacto previo, no de la base). Cada impacto emite su propio `hit` y `damage`.

**Habilidades pasivas de disparo (motor 5):**

- **Cuero Curtido:** una vez por combate, el golpe que la tumbaría la deja con 1 de vida.
- **Callo Viejo:** cada impacto que recibe hace 2 menos de daño (armadura persistente).
- **Pies Ligeros:** tras esquivar, el siguiente ataque no se esquiva y suma +15 al combo.
- **Brazo de Fragua:** el primer ataque pega x2,5; si lo esquivan o lo paran, se pierde _(motor 8: era x2 al primer golpe que conectaba)_.
- **Resuello:** al bajar del 30% de vida, suma +8 de velocidad el resto del combate.
- **Mano Zurda:** 15% de bloquear un impacto.
- **Revire:** 20% de contraatacar **tras encajar un golpe** (no tras esquivar).

**Activas (una vez por combate):** Trago Largo (cura 50%), Seguidilla, antes Zurriagazo (tres ataques seguidos; _motor 8: era el siguiente golpe x2_), Zancadilla, antes Desjarrete (quita turno al rival, lo desarma y le da una patada).

**Gestión de armas:**

- Cambiar de arma **descarta** la que se llevaba: por eso el arsenal se agota dentro del combate.
- Las **arrojadizas solo se lanzan**, nunca se usan de cerca, y traen un número de tiros por combate (`stock`): las de uno revientan al lanzarse y las demás se agotan _(Ajustado en motor 6: antes no se agotaban)_. Un lanzamiento es un solo impacto, sin combo _(motor 7)_. La Hachuela es la única arma de mano que se lanza: pega ×1,25 y se queda en el suelo el resto del combate _(motor 7)_.
- Las armas de mano pueden **romperse** en cada impacto que conecta (`breakChance`, de 1 en las de acero a 30 en la Banqueta) _(motor 6)_. Rota o agotada, se pelea a puños hasta sacar otra.
- Ser desarmado deja el arma inservible. Sin arma se pelea a puños, siempre disponibles.
- `disarm` solo mediante la habilidad activa correspondiente (Zancadilla).

**Mascotas:** cuestan resistencia al dueño (chucho 2, mastín 3, jabalí 6, con suelo en 0; _ajustado en motor 5: eran 2/4/8_). Pelean por ti, pero te hacen más frágil.

**Tope de turnos:** 500. Si se alcanza, gana quien tenga mayor porcentaje de vida restante.

**Cómo se mide el equilibrio:** `pnpm balance` comprueba los objetivos de sensación de `COMBATE.md` §3 y las victorias por categoría de arma **cara a cara, con ambos armados**. Medir "tener arma contra no tenerla" da 86% para cualquier categoría: eso mide que un arma vale más que una habilidad, no que una categoría domine a otra.

### Catálogo inicial (nombres y efectos originales)

- **14 armas** en las 5 categorías: rápida, media, larga, pesada, arrojadiza _(motor 6: se suman Vara de Fresno, Garrafa de Greda y Cuchillos de Tiro; motor 7: la Hachuela)_. Campos: `id, name, category, damage, accuracyBonus, interval, comboRate, strengthScale, reach, throwWeight, stock, breakChance`. `throwWeight` es el peso de lanzar en el sorteo de cada turno (0 = nunca); con el tiempo, todas las armas tendrán el suyo.
- **10 habilidades**, mezcla de pasivas de disparo (Cuero Curtido, Callo Viejo, Pies Ligeros, Brazo de Fragua, Resuello, Mano Zurda, Revire) y activas (Trago Largo, Seguidilla, Zancadilla). Campos: `id, name, type, effect`.
- **3 mascotas** con stats propias y un `enduranceCost` que paga el dueño.

---

## 7. Eventos del combate

Los tipos los define **`packages/engine`** (TypeScript plano), que es quien los produce y no puede depender de Zod (§12). **`packages/shared`** construye encima la unión discriminada de Zod por `type`, más una comprobación a nivel de tipo que rompe `pnpm typecheck` si los dos se desincronizan. Tipos de evento:

`start`, `spawn`, `turn`, `move`, `attack`, `hit`, `evade`, `block`, `counter`, `damage`, `heal`, `drawWeapon`, `throwWeapon`, `disarm`, `weaponLost`, `skill`, `death`, `end`.

- Cada evento referencia a los combatientes por id (`A`, `B`, `A-pet-0`, etc.).
- `damage` incluye la vida restante para que el cliente no tenga que calcular nada.
- El log debe ser suficiente para animar el combate sin volver a ejecutar el motor.

---

## 8. API (Fastify, prefijo `/api`)

| Método | Ruta                      | Acceso  | Descripción                                                          |
| ------ | ------------------------- | ------- | -------------------------------------------------------------------- |
| GET    | `/me`                     | cookie  | Guardián actual y sus luchadores (lo crea si no existe)              |
| POST   | `/brutes`                 | cookie  | Crear luchador `{ name }` → luchador + enlace de recuperación        |
| POST   | `/claim`                  | cookie  | `{ token }` asocia un luchador al guardián actual                    |
| POST   | `/account/register`       | cookie  | `{ email, password }` manda un enlace de confirmación (202); al abrirlo, el guardián pasa a ser cuenta. Si el correo ya tiene cuenta responde igual y a su dueño le llega un enlace de acceso |
| POST   | `/account/login`          | —       | `{ email, password, adoptar? }` entra; con `adoptar`, se lleva los peleones anónimos |
| POST   | `/account/link`           | —       | `{ email }` envía un enlace de acceso (responde `ok` siempre)        |
| GET    | `/account/link/:token`    | —       | A qué correo lleva el enlace, sin gastarlo                           |
| POST   | `/account/link/use`       | —       | `{ token, adoptar? }` entra con el enlace                            |
| POST   | `/account/password`       | cuenta  | `{ password, actual? }` la cambia y cierra las demás sesiones        |
| POST   | `/account/logout`         | cookie  | Cierra la sesión de este dispositivo                                 |
| GET    | `/brutes/:slug`           | público | Perfil, stats, equipo, récord, **puesto en ranking**                 |
| GET    | `/brutes/:slug/fights`    | público | Historial paginado                                                   |
| GET    | `/brutes/:slug/opponents` | dueño   | 6 oponentes sugeridos                                                |
| POST   | `/brutes/:slug/fights`    | dueño   | `{ opponentSlug }` → ejecuta y guarda el combate, devuelve `fightId` |
| GET    | `/brutes/:slug/level-up`  | dueño   | Opciones pendientes                                                  |
| POST   | `/brutes/:slug/level-up`  | dueño   | `{ choiceIndex }` aplica la mejora                                   |
| GET    | `/fights/:id`             | público | Snapshots + log para la repetición                                   |
| GET    | `/ranking`                | público | **Ranking global** (paginado, sin bots, orden: nivel, victorias, antigüedad) |
| GET    | `/rankings`               | público | **Tablas de hoy** por tramo de nivel (solo ataques; reglas en `packages/engine/src/tablas.ts`) y cómo van los propios |
| POST   | `/feedback`               | público | **Reportar un peleón** (nombre, slug, motivo, opcional email)        |
| POST   | `/reclutar`               | dueño   | Genera/obtiene el enlace de reclutamiento del peleón                 |

- Validar entrada y salida con los esquemas Zod de `packages/shared`.
- El endpoint de combate debe ser transaccional: verificar límite diario, sin elección pendiente, oponente válido; ejecutar `simulate`; guardar combate; actualizar XP, récord y peleas del día; crear `LevelUpChoice` si corresponde.
- Validación de nombres: 3 a 24 caracteres, letras, números, guion, guion bajo y espacio; lista de palabras bloqueadas. Los límites viven en `NAME_MIN`/`NAME_MAX` de `packages/shared`. _(En Fase 3 se subió a 5 porque con 3 salían nombres como "asd"; se volvió a 3 para que entren nombres cortos corrientes como "Ana" o "Leo", que se quedaban fuera sin explicación. El tope pasó de 20 a 30 porque nombres como "Bastardo de la cadena" no cabían, y luego bajó a 24: con 30, el pie del combate pasaba de dos líneas en el móvil en el 13% de las acciones, y con 24 en el 7%. Los nombres ya creados más largos siguen valiendo: el límite solo se aplica al crear.)_

---

## 9. Frontend

### Rutas

- `/` — crear luchador y lista de "mis luchadores".
- `/b/:slug` — ficha (celda): personaje, stats, armas, habilidades, mascotas, historial, botón de pelear si eres dueño, **puesto en ranking y cuenta atrás a la próxima tanda**.
- `/b/:slug/arena` — elegir oponente entre 6.
- `/b/:slug/level-up` — elegir entre 2 mejoras.
- `/fight/:id` — repetición del combate, con botón para copiar enlace y **menú de compartir nativo (Web Share API) / copiar en escritorio**.
- `/claim/:token` — recuperar luchador.
- `/ranking` — las tablas de hoy por tramo de nivel y, con `?ver=siempre`, el **ranking global** con tabla responsive: en móvil lista densa de 3 columnas (puesto, nombre, nivel+récord) y barra fija al pie con el puesto propio; en desktop tabla de 4 columnas con fila propia destacada.
- `/legal` — **página legal** (términos, privacidad, contacto).
- `/reclutar/:slug` — **página de reclutamiento**: muestra el peleón del maestro y botón para crear el propio (da +1 pelea diaria al maestro, tope +3).

### Render del combate (PixiJS)

- Componente React que monta una `Application` de Pixi y la destruye al desmontar.
- `FightPlayer` recibe el log y construye una línea de tiempo GSAP: cada tipo de evento tiene una función que genera sus tweens.
- **Ritmo: una acción de un peleón dura un segundo**, siempre. Los eventos de ese turno se reparten ese segundo según su peso. Cada ataque de más en el turno añade otro segundo, porque es otra acción: un contraataque, o la tanda de la Seguidilla _(motor 8)_. _(Antes cada evento traía su propia duración y un turno podía durar 0,32 s o 2,0 s: se veía a tirones.)_ Se mide con `pnpm --filter @camorra/web ritmo`.
- Controles: reproducir/pausar, velocidad x1/x2, saltar al final.
- Barras de vida y nombres como overlay.
- Diseño responsive, pensado también para móvil.

### Personajes vectoriales (estilo cartoon)

- **Rig tipo "paper doll":** cada personaje se arma con partes SVG separadas (cabeza, pelo, torso, brazo superior e inferior, piernas, arma en mano) como sprites anidados con pivotes en las articulaciones.
- **Apariencia desde el nombre:** el hash elige variantes de cada parte y una paleta de colores (piel, pelo, ropa), aplicada con `tint` o generando el SVG con los colores ya puestos.
- **Animaciones definidas en código** como keyframes de rotación y posición por parte: `idle`, `walk`, `attack` (por categoría de arma), `hit`, `evade`, `block`, `throw`, `death`, `victory`.
- Las armas y mascotas también son SVG.
- Primera iteración con figuras geométricas simples; el arte final se reemplaza sin tocar la lógica, siempre que respete los nombres de partes y los pivotes.
- Las partes SVG deben tener trazo grueso, colores planos y proporciones exageradas (cabeza grande).
- **Doble renderer:** el mismo `Appearance` se consume en el combate (PixiJS) y en la ficha (SVG React plano), sin arrastrar Pixi a la pantalla de perfil. Ver `ARTE-Y-TOKENS.md` §1.6.
- **Campos de `Appearance` actuales:** `body` (3), `head` (4), `hair` (6), `skinColor` (5), `hairColor` (6), `clothColor` (8), `clothColor2` (8, opcional), `brow` (4), `mouth` (4), `beard` (6), `mark` (6), `outfit` (6) = 59.719.680 combinaciones todas dibujables.
- **Sombreros:** preparados en el dibujo (`montarCabeza(rasgos, sombrero)` pinta `bajoSombrero`), sin campo en `Appearance` aún. Ver `ARTE-Y-TOKENS.md` §1.6.

### Tokens de diseño compartidos

- `packages/shared/src/tokens.ts` exporta paletas, grosores, fuentes y variables CSS (`--tinta`, `--papel`, `--madera`, `--oro`, `--acento`, `--gana`, `--pierde`, `--linea`, `--borde`, `--radio`, escala tipográfica, espaciado). Los componentes UI (`ui.tsx`) y el CSS (`styles.css`) consumen solo tokens.
- **Componentes base en `ui.tsx`:** `Boton` (principal/secundario), `Tarjeta`, `Chips`, `Estadistica`, `Barra`, `Pagina` (con `cabecera` = cartel de madera), `TarjetaBoton`, `CompartirEnlace`, `Escenario`, `NadieAqui`, `Resultado` (`cuenta()`, `record()`).
- **Breakpoint único:** 48rem. Además `(hover: hover)` y `prefers-reduced-motion`.
- **Modo oscuro:** no se hace (tokens preparados, pero el arte del combate no lo tiene).

---

## 10. Fases de desarrollo

Cada fase termina con tests pasando, lint limpio y un commit.

### Fase 0 — Base del proyecto

- Monorepo pnpm, TypeScript strict, ESLint, Prettier, Vitest.
- Docker Compose con PostgreSQL.
- CI en GitHub Actions: instalar, lint, typecheck, test.
- **Listo cuando:** `pnpm test` y `pnpm dev` funcionan en limpio.

### Fase 1 — Motor de combate

- PRNG con semilla, generación de luchador desde nombre, catálogo, `simulate()`, generación de opciones de nivel.
- Tests:
  - Misma entrada → mismo log (determinismo).
  - Todo combate termina (propiedad probada con miles de semillas).
  - Ningún evento referencia a combatientes muertos.
  - La vida nunca es negativa ni supera el máximo.
- Script `pnpm balance` que simula 10.000 combates entre luchadores aleatorios del mismo nivel e imprime tasa de victoria por arma, habilidad y mascota, y duración media.
- **Listo cuando:** ningún elemento del catálogo supera el 60% de victorias en el script de balance.

### Fase 2 — Backend

- Esquema Prisma y migraciones.
- Guardianes, cookies y enlaces de recuperación.
- Todos los endpoints de la sección 8 con validación Zod.
- Script de seed con bots (240 bots, niveles 1–30).
- Tests de integración contra una base de datos de test.
- **Listo cuando:** se puede crear un luchador, pelear, subir de nivel y ver un combate solo con llamadas HTTP.

### Fase 3 — Frontend funcional

- Todas las rutas de la sección 9.
- El combate se muestra primero como **log de texto** animado (una línea por evento).
- **Listo cuando:** el ciclo completo se juega en el navegador.

### Fase 4 — Render del combate con placeholders

- `FightPlayer` con PixiJS y GSAP usando formas simples.
- Todos los tipos de evento tienen animación.
- **Listo cuando:** cualquier combate guardado se reproduce de principio a fin sin errores.

### Fase 5 — Arte vectorial

- Rig paper doll con partes SVG, variantes generadas desde el nombre, animaciones completas, armas y mascotas.
- Mismo personaje en la ficha y en el combate.
- **Listo cuando:** dos nombres distintos producen personajes visiblemente distintos y todas las animaciones se ven bien.

### Fase 6 — Pulido y despliegue

- Estados de carga y error, páginas 404 (`NadieAqui` con peleón "Nadie" sacado del motor), metadatos Open Graph para compartir combates (`og.png` en `apps/web/public`).
- Test end-to-end con Playwright del flujo principal.
- Despliegue (Kamal en VPS Pantheon: `https://camorra.florescaceres.cl`). El servidor sirve el build estático del frontend.
- **Listo cuando:** está en línea y el flujo principal pasa en producción.

### Hecho (fases futuras completadas)

- **Ranking:** `GET /api/ranking` y la página `/ranking`, ordenando por nivel y victorias, con los bots fuera. La ficha trae el puesto y una cuenta atrás hasta la próxima tanda de peleas. Responsive: móvil 3 columnas + barra fija pie; desktop 4 columnas + fila propia.
- **Pupilos/Reclutamiento:** enlace `/reclutar/:slug`. Cada recluta da al maestro **+1 pelea diaria**, con tope de +3. Reclutarse a uno mismo no cuenta (se comprueba el guardián), y un bot no puede ser maestro.
- **Feedback/Reportar:** `POST /api/feedback` + `ReportarProblema.tsx` en la ficha. Guarda motivo, slug, opcional email.
- **Torneo diario:** `/torneo`, eliminación directa con un solo cuadro. Te inscribes hoy y se juega mañana, una ronda por hora, con la final a las 21:00 de Chile. Mínimo 4 inscritos, hasta 2 por persona, sin bots. No toca experiencia, peleas del día ni competencia; el campeón lleva la copa. En cada ronda, un aviso push a quien peleó en ella. Diseño en `docs/superpowers/specs/2026-12-25-torneo-diario-design.md`.
- **Página legal:** `/legal` con términos, privacidad (cookie guardián) y dirección de contacto.
- **Compartir nativo:** `CompartirEnlace` usa Web Share API en móvil, `navigator.clipboard` en escritorio; siempre confirma antes de copiar.

### Fases futuras

- Sonido.

---

## 11. Restricciones de contenido original (obligatorias)

Las mecánicas y reglas de un juego no están protegidas por derecho de autor, pero la expresión concreta sí. Estas restricciones aplican a todas las fases.

### Prohibido

- Usar los nombres "El Bruto", "La Brute" o "MyBrute" en el título, el dominio, el logo, la interfaz, los metadatos o las palabras clave. En el README se puede decir "inspirado en", nada más.
- Copiar o extraer arte, sprites, sonidos, música, fuentes o textos del juego original o de cualquier versión ripeada.
- Copiar los nombres propios de armas, habilidades y mascotas del original.
- Copiar código de remakes existentes (incluido el de Eternaltwin). Si se consulta alguno como referencia conceptual, revisar antes su licencia: si es GPL o AGPL, copiar código obliga a liberar este proyecto bajo la misma licencia. Lo correcto es escribir una implementación propia.
- Reproducir la composición de pantalla, la paleta y el diseño de personaje del original de forma casi idéntica.

### Obligatorio

- Inventar nombres propios para las 10 armas, las 10 habilidades y las 3 mascotas. Deben sonar a este juego, no ser traducciones ni variantes de los del original.
- Todo el arte SVG se dibuja desde cero para este proyecto, con un estilo cartoon y una paleta definidos aquí y distintos a los del original.
- Todos los textos de interfaz son originales.
- Las fuentes tipográficas deben tener licencia de uso web verificada (p. ej. SIL Open Font License) y quedar documentadas en `CREDITS.md`, junto con cualquier otro recurso de terceros y su licencia.
- Elegir un nombre y un dominio propios antes del despliegue (Fase 6), y verificar que no colisionen con una marca existente en el registro de marcas correspondiente.

### Contenido generado por usuarios

Como el nombre del luchador es texto libre, los usuarios crearán personajes con nombres de marcas, personajes de ficción o personas reales. Incluir desde la Fase 2:

- Lista de palabras bloqueadas en la validación de nombres, configurable y fácil de ampliar.
- Un endpoint o formulario para reportar un luchador.
- Una forma sencilla de renombrar o eliminar un luchador a petición (comando administrativo basta).
- En la Fase 6: términos de uso, política de privacidad (la cookie de guardián) y una dirección de contacto para solicitudes de retiro.

---

## 12. Instrucciones para Claude Code

- Trabajar **una fase a la vez**, en orden. No avanzar sin que se cumpla el criterio de "Listo cuando".
- Antes de cada fase, proponer un plan corto de tareas y esperar confirmación.
- El motor (`packages/engine`) no puede importar nada de `apps/*` ni tener dependencias externas.
- Todo lo que cruce la red se valida con los esquemas de `packages/shared`.
- Si una regla de la sección 6 resulta problemática, proponer el cambio en lugar de improvisarlo, y actualizar este archivo.
- La sección 11 no es negociable. Al escribir el catálogo, los textos de interfaz o el arte, si un nombre o un diseño se parece al del juego original, cambiarlo. Ante la duda, preguntar.
- Mantener `CLAUDE.md` con comandos útiles y convenciones que vayan surgiendo.