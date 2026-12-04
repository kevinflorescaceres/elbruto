# Rotura del arma en el impacto

**Por que:** el arma de mano se rompia cuando el golpe ya habia terminado (beat propio de
`weaponLost` tras el del impacto), y se leia como si se partiera sola en la mano.

**Que:** los trozos y el "¡Crac!" salen en el beat del contacto (`hit` o `block`), donde ya va el dano.

- `fightScene.ts`, `case 'weaponLost'` con `rota` y sin arma en vuelo: buscar hacia atras el ultimo
  beat `hit`/`block` y meterle `toss` (rota) y el float. Sin el move `weapon: 'punos'` (su salto de
  escala en pleno golpe se lee como tropiezo; `toss` ya cambia el arma a punos).
- El beat de `weaponLost` se queda sin moves: conserva leyenda y ritmo.
- Agotada y lanzadas, sin cambios. Motor sin cambios: `ENGINE_VERSION` igual.
- Comprobar en `/dev/combate` de donde salen los trozos con el brazo estirado.

**Descartado:** mover tambien la leyenda al golpe y quitar el beat (cambia el ritmo del turno).
