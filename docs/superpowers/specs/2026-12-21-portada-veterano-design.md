# Portada de quien ya juega: lo que te pasó, a quién retar y el día en números

Fecha: 2026-12-21. Estado: aprobado por Kevin el 2026-12-21.

## Para qué

La portada empieza por la tabla de otros y termina en «Tu día», cuatro frases seguidas que mezclan datos del
jugador con los de un solo peleón. Kevin la encuentra plana y no le dan ganas de leerla.

**Objetivo:** que la portada sea relevante e invite a jugar, y que se vea que hay más gente jugando.

**No entra:** la portada de quien llega (`2026-12-21-portada-hero-design.md`), paleta o letras nuevas, `/ranking`,
cambios en las reglas del combate, varias tablas diarias en un carrusel (idea de Kevin para otro PR).

**Sería un fracaso si:** vuelve a ser texto que leer, repite el mismo dato en varios sitios o enseña actividad inflada.

## Enfoques

- **Empezar por lo que te pasó, con peleas recomendadas (elegido).** Es personal y cambia en cada visita. Los días
  sin ataques, la portada abre con «A pelear».
- **Empezar por tus peleones.** Resuelve tener varios, pero se parece a «Mis peleones». Se toma de aquí el selector.
- **Solo una cartelera de peleas.** Vistosa, pero el servidor tendría que elegirlo todo. De aquí salen las recomendadas.
- **Solo reordenar.** Barato, sin motivo nuevo para volver.
- **Podio con caras en el cartel.** Descartado por Kevin: poca información, y repetía la tabla. Las caras pasan a la tabla.

## La página, de arriba abajo

### 1. Cartel de madera: título y cuenta atrás

- «Hoy en la calle», sin bajada: Kevin no lee nunca ese texto.
- Una pizarra con «La tabla cierra en» y horas, minutos y segundos en grande. En el escritorio, a la derecha del
  título; en el móvil, debajo. Al llegar a cero se renueva la tabla, como ahora.
- El lector de pantalla oye la hora de cierre una vez, no cada segundo.
- Si falla la carga, el cartel queda solo con el título.

### 2. «Mientras no estabas», solo si te han atacado

- Hasta tres ataques: busto del rival, a quién atacó, «Ganaste» o «Perdiste», cuándo y «Ver pelea».
- Si perdiste y aún puedes atacarle, botón «Revancha», que gasta una pelea normal.
- Salen los que no habías visto y los de hoy ya vistos, para que no desaparezcan al recargar.
- En la portada sustituye al aviso emergente. En las demás páginas el aviso sigue igual, con su opción en `/opciones`.
  Quien lo tenga apagado también ve esta sección: no interrumpe.

### 3. «A pelear»

- Junto al título, la racha de días a palotes, con su frase.
- Con varios peleones, un selector: nombre y peleas que le quedan, o «mejora lista». Empieza en el que elige hoy
  `peleonDeHoy`. Sustituye a la segunda tarjeta. Con uno solo no sale.
- La tarjeta del peleón elegido, como ahora.
- **Peleas recomendadas para él**, hasta tres, sin repetir rival y cada una con su porqué:
  1. **Gratis hoy:** su rival del día.
  2. **Revancha:** el último que le ganó y no sale ya en «Mientras no estabas».
  3. **Va N.º hoy:** alguien por encima de él en la tabla de hoy, dentro de su rango de ataque.
- Las que no existan no se rellenan. Sin peleas, solo queda la gratis si no la ha usado; con una mejora pendiente, ninguna.
- Un toque pelea, como hace hoy «Retar».

### 4. «Los que más pegan hoy»

- La única tabla: 10 filas en vez de 5, con el busto de cada uno a la izquierda del nombre, también en el móvil.
- Todos tus peleones marcados. Si el mejor de los tuyos no cabe, va aparte, como ahora, con lo que le falta para
  el podio («a 3 victorias del podio»).
- Sin la nota «Solo salen los que han ganado alguna». Sin ganadores: «Nadie ha ganado todavía hoy. Estrena el día.»

### 5. «Hoy, en números» y «Para ver»

- Pizarra con cuatro cifras grandes: peleones que han peleado, peleas, batacazos y rachas cortadas.
- Son las de todo el día. «Peleones» no cuenta bots; «peleas» cuenta todas las 1v1 que empieza un jugador.
- Batacazos y rachas cortadas enlazan a «Para ver», justo debajo. Una cifra a cero no sale; sin peleas hoy, no sale la sección.
- «Para ver», igual que ahora.

### Lo que se va

- «Tu día» como sección, «lo verá toda la tabla» y el sello «Rival».
- El puesto repetido bajo «A pelear» y la bajada del cartel.

## Servidor

- `/api/hoy`: 10 filas con su aspecto, y cuántas peleas, batacazos y rachas cortadas hubo en todo el día (hoy solo se
  miran las 500 últimas peleas para elegir las destacadas).
- `/api/avisos/peleas`: aspecto y nivel del rival, y si se le puede atacar. Las de hoy ya vistas, para la portada.
- `GET /api/brutes/:slug/recomendadas`: las tres, con su motivo. Quién se elige lo decide el motor, no el servidor.
- Sin migraciones propias.

## Reparto

1. **PR 1:** cuenta atrás, «Mientras no estabas», racha junto al título, tabla con caras, «Hoy, en números» y adiós a «Tu día». El rival del día queda
   de momento como una tarjeta bajo «A pelear». Sale de `main`.
2. **PR 2:** selector y peleas recomendadas. Depende del #144, que trae la pelea gratis.

La rama `feat/portada-hero` también toca `Home.tsx` y `styles.css`: el segundo en entrar se rebasa.

## Comprobaciones

- Tests del motor para la elección de recomendadas; de integración para las tres rutas.
- `flujo.spec.ts` busca `.hoy-tu-dia`: pasa a buscar la fila propia en la tabla.
- Capturas a 390 y 1280 px: sin peleas hoy, con pocas y con muchas; uno y varios peleones; con y sin ataques; sin peleas; mejora
  pendiente; nombres largos. `ux-reviewer` en cada PR.
- Cada PR lleva su entrada en `novedades.ts` y actualiza el brief `.impeccable/surfaces/src-pages-home-tsx.md`.
