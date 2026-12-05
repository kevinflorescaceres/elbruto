# Bots con nombres chilenos y pestaña «Bots» en la Arena

Fecha: 2026-12-03. Diseño corto, aprobado por Kevin en conversación.

## Por qué

- Kevin no encontraba bots: la lista de rivales pone primero a los jugadores y los bots solo rellenan hasta 6.
  Quiere poder pelear con bots a propósito, sin cambiar la lista de siempre.
- Los nombres de bot eran defectos físicos (Tuerto, Manco, Bizco...) con apodos sevillanos. Quiere fuera
  «tuerto», «manco» y «bizco» de todo el proyecto, y nombres con sabor chileno y más variados.

## Objetivos

1. Pestañas «Rivales | Bots» en la Arena. «Rivales» = la lista actual, intacta. «Bots» = 6 bots al azar de
   nivel ±1, vía `GET /api/brutes/:slug/opponents?solo=bots`. Pelear con un bot cuenta igual (pelea diaria, XP).
2. Nombres de bot = `NOMBRE APODO`, sin número de nivel, combinación única en todo el juego.
3. Renombrar en producción los 240 bots existentes (8 por nivel, 1-30), conservando id y peleas.
4. Quitar Tuerto, Manco y Bizco (y Zurda/Manca/Bizca) de tests, `preview.ts`, `DevCombate.tsx` y seed;
   regenerar `og.png`.

## No objetivos

- No cambia cuántos bots hay (8 por nivel) ni el orden/tamaño de la lista «Rivales».
- No se marcan los bots en la interfaz más allá de la pestaña.
- Bots personalizados («El Tila»): se diseñan aparte.

## Listas

Nombres (40): Choro, Bacán, Seco, Picante, Pillo, Bravo, Terco, Porfiado, Lolo, Cabro, Pirquinero, Pampino,
Huaso, Arriero, Guaripola, Patiperro, Pelusa, Chilote, Nortino, Porteño, Sureño, Serrano, Zorro, Chuncho,
Cóndor, Quique, Chato, Moreno, Organillero, Chinchinero, Feriante, Lanchero, Afilador, Tiuque, Huemul, Puma,
Cachorro, Pancho, Lucho, Toño.

Apodos (17): del Cerro, de la Chimba, del Puerto, de la Vega, del Mapocho, de la Pampa, de la Estación,
el Gallo, de Yungay, del Matadero, de Chiloé, del Cajón, de la Quebrada, de Lota, de la Frontera, del Valle,
de la Caleta.

## Asignación

- Índice global `k = (level - 1) * 8 + i` (0..239). Candidato: `NOMBRES[k % 40] + ' ' + APODOS[k % 17]`.
  40 y 17 son coprimos: las 680 primeras combinaciones son todas distintas.
- Cada candidato pasa `checkName` (largo 3-24, lista de bloqueo) y no puede chocar con un slug existente que no
  sea el propio bot ni con otro bot ya asignado. Si falla, se prueba el siguiente apodo
  (`APODOS[(k + n) % 17]`, n = 1, 2...) hasta encontrar uno libre.

## Renombrado en producción (una vez)

- Los bots existentes se reconocen por el sufijo `-<nivel>` de su slug (los nuevos no llevan número). Dentro de
  cada nivel, ordenados por slug, reciben los `i = 0..7`.
- Se actualizan nombre, slug, apariencia y todas las estadísticas (el nombre decide la semilla, así que cambian
  cara, stats y crecimiento). Las peleas se conservan; las repeticiones antiguas muestran el nombre viejo
  (sale del snapshot guardado).
- El seed sigue siendo idempotente y correctivo.

## Enfoques considerados

- Arena: pestañas (elegido) frente a página aparte «Entrenar» (ruta nueva en dos sitios, duplica la Arena).
- Bots existentes: renombrar (elegido) frente a borrar y resembrar (el borrado arrastra en cascada las peleas).
- Nombres largos: saltar al siguiente apodo (elegido) frente a acortar apodos.

## Lo que queda al implementador

- Dónde vive la lógica de nombres: si decide algo de juego, en el motor (regla del repo), no en `apps/server`.
- Nombres sustitutos en `preview.ts`/`DevCombate.tsx`/tests; el banco de pruebas mantiene su mezcla de sexos.
- Cómo se ejecuta el renombrado (dentro del seed o comando de `pnpm admin`) y su comprobación previa en seco.
