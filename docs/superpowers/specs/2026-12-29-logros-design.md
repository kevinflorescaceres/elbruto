# Logros del jugador

## Para qué
Dar metas a largo plazo a quien juega, sin premio: el logro y su fecha son el premio.

## Qué se ve
Página privada «Mis logros», enlazada desde Mis peleones. Doce logros (ampliados por Kevin el 2026-12-29, con más
peldaños donde tenía sentido). Los umbrales están en `packages/engine/src/logros.ts`:

- **Peleas:** victorias, mejor racha, ganar defendiendo, vencer gigantes, cortar rachas de 5 o más, ganarle a quien te
  había ganado 3 seguidas y ganar sin que te quiten vida (los dos últimos, de una sola vez).
- **Competencia:** podios y primeros lugares.
- **Constancia y reclutas:** mejor nivel, días seguidos y reclutas que llegan a nivel 5.

Mejor racha, nivel y días guardan la mejor marca; el resto se suma.

Cada logro es una sola línea: niveles ganados y cuánto lleva hacia el siguiente. Al tocarla se despliegan la barra y los
pasos con su fecha (Kevin, 2026-12-29, tomando como modelo los logros de Hattrick).
Lo nuevo se avisa en el final del combate (sin adelantar el resultado) y con una marca en el enlace
hasta abrir la página. Sin cuenta, la página recuerda que los logros se quedan en ese navegador.

## Fuera
Premios, skins, perfil público, nombre de jugador, porcentaje de jugadores y peleas 2v2.

## Enfoques
- Calcular al mirar: sin fecha y el progreso bajaría al borrar o pasar un peleón. Descartado.
- **Guardar progreso y niveles ganados: elegido.** Pedido por Kevin (2026-12-29).
- Contadores genéricos por eventos: demasiado para cuatro logros.
- Servicio externo: dependencia y datos de jugadores fuera.

## Datos
- `ProgresoLogro(keeperId, logro, progreso)`, clave (keeperId, logro). Nunca baja.
- `LogroGanado(keeperId, logro, nivel, dia, antesDe, vistoEn?)`, clave (keeperId, logro, nivel).
  `dia` es el día de juego, como en `Podio`. Con `antesDe`, se ganó antes de ese día y no se sabe cuándo.
- Sin clave foránea a Keeper: insertar bloquearía esa fila después de los peleones, al revés que
  las cuentas, y podrían interbloquearse. Al borrar un guardián se borran o traspasan a mano.
- Catálogo, umbrales y la regla de cada progreso (sumar o quedarse la mejor marca), en el motor.
  No cambia el combate: `ENGINE_VERSION` no sube.

## Cuándo se apunta
En la misma transacción que lo causa, para no perder ni repetir una suma:
- **Pelea 1v1:** racha nueva del que gana (también si defendía), días del atacante y, si el atacante
  llega a nivel 5, recluta para el dueño de su maestro.
- **Cierre del día:** podios, con la fecha de ese día de competencia.
- Se escribe solo si el progreso sube, ordenado por guardián y logro. Cada nivel ganado deja registro.

## Cambios de dueño
- Peleón que pasa a otro: los logros se quedan con quien los ganó.
- Navegador anónimo que entra en una cuenta y trae sus peleones: podios y reclutas se suman, en
  racha y días queda la mejor marca, y de cada nivel la fecha más antigua.

## Lo ya jugado
La migración reparte al dueño actual lo que sus peleones ya tienen. Fecha exacta para los podios
(`Podio.dia`) y para las rachas que se encuentren en las peleas guardadas. Días y reclutas,
«antes del» día del despliegue. No avisan uno a uno: una sola marca en el enlace.

## Red
`GET /api/logros` y `POST /api/logros/vistos`, solo del guardián de la petición, con Zod en ambos lados.

## Pruebas
Umbrales en el motor; pelea, defensa, recluta, cierre repetido, traspaso, fusión y migración contra la
base; un e2e de la página y del aviso. Entrada en novedades y repaso de `Legal.tsx`.

## Conteo en producción (2026-12-29)
18 jugadores han atacado, con 7.216 peleas desde el 24 de noviembre. Cuatro logros se quedaban cortos y se alargaron:
ganar defendiendo (el que más lleva, 883), victorias (1.702), vencer gigantes (74) y cortar rachas (70).
