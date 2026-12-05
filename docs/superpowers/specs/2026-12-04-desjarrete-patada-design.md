# Desjarrete: una patada a las corvas (motor 8)

## Por que

El golpe de Desjarrete pegaba con el arma en mano (`resolveAttack(..., actor.weapon, ...)`): con su
combo, su esquiva y su desgaste, asi que el arma podia romperse en el. Kevin decidio (2026-12-04) que
pegue con los punos. Como quien lo usa puede seguir empunando un arma (y la tranca va a dos manos),
el golpe es una **patada a las corvas**: el arma sigue en la mano y la pierna hace el trabajo.

## Approaches

- **Patada (elegida):** numeros de los punos, el arma no se toca, animacion nueva solo de pierna.
  Funciona con cualquier arma, tambien a dos manos.
- Punetazo con la mano libre: descartado, no hay mano libre con armas a dos manos.
- Guardar o soltar el arma para pegar: descartado, cambia la mecanica sin ganar nada.

## Motor (sube `ENGINE_VERSION` a 8)

- El golpe usa `FISTS`: dano, escalado de fuerza, precision y esquiva de los punos. El arma de
  quien patea no se desgasta ni se rompe (`seRompe` ya devuelve false con los punos).
- **Un solo impacto, sin combo** (mi decision: una patada es un golpe, y asi el cliente no tiene que
  inventar punetazos de seguimiento con la mano del arma). El quiebro de Pies Ligeros no suma combo
  al patear. Se mantienen esquiva, bloqueo y contraataque.
- Se acerca como cualquier golpe corto (evento `move`, alcance 1).
- El log no cambia de forma: `skill` desjarrete, `disarm` si lleva arma, `move`, `attack` con
  `weapon: 'punos'`.
- `pnpm balance` para ver donde queda Desjarrete; `combate.md` §4.10 y la tabla de mañas al dia;
  la huella de `simulate.dorado.test.ts` se rehace.

## Cliente

- Animacion nueva `attackPatada` en `art/poses.ts`: la pierna de delante barre baja hacia las
  corvas del rival, el torso compensa hacia atras, los brazos quedan en guardia (el arma en su sitio).
- `fightScene.ts`: un `attack` con `weapon: 'punos'` que llega tras el `skill` desjarrete del mismo
  peleon (sin otro `attack` suyo entre medias) se anima como patada. Las repeticiones antiguas, en
  que el golpe iba con el arma, siguen animandose con el arma: el log trae otra arma.
- Textos: la maña dice «Una patada a las corvas, una vez por pelea: el rival pierde su siguiente
  turno y suelta el arma.»; el combate en texto, «le barre las piernas de una patada.», y el
  `attack` que sigue no repite «ataca con Puños».
- Hoja de contacto de poses con `pnpm --filter @camorra/web art` para mirarla.

## Fuera

Novedades y release: los lleva la sesion de la tanda 1 o un PR aparte cuando se despliegue.
