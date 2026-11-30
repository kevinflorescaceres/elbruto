---
name: nuevo-elemento
description: Úsala cuando haya que añadir, quitar, renombrar o retocar un arma, una maña o un bicho del catálogo de Camorra (packages/engine/src/catalog.ts), o al planear armas, mañas o bichos nuevos.
---

# Un elemento nuevo en el catálogo

Lo mecánico (balance, `ENGINE_VERSION`, arte) está en `.claude/rules/combate.md` y `.claude/rules/arte.md`.
Esto es lo que el código no cuenta:

- **El nombre se acuerda con Kevin antes de escribir código.** Original (plan.md §11): hampa de taberna
  del Siglo de Oro, germanía. Ni traducido ni calcado del inglés ("Segundo Aire" es _second wind_).
- **Un `id` publicado no se quita ni se renombra.** Está en `Brute.weapons`/`skills`/`pets` y en el JSON
  de `Fight.snapshotA/B` y `Fight.log`; `getWeapon` y compañía revientan con uno que no existe. Se cambia
  `name`. Retirar un elemento no existe todavía: todo el catálogo se ofrece al subir de nivel.
- **Que pase el test no es que se vea bien.** Mira `armas.svg`/`bichos.svg`
  (`pnpm --filter @camorra/web art <dir>`) y un combate en `/dev/combate/:semilla`.
- **Una segunda maña de disparo** (`lastStand`, `secondWind`, `afterDodge`, `firstBlow`) no funciona:
  `SKILL_DE` en `simulate.ts` toma la primera con ese `kind` y `pasivas.*` se pisa. Antes de proponerla,
  mira si ya existe una igual en `SKILLS`.
- **Una maña que solo sirve contra un arma** se excluye de `STARTER_SKILLS` (`brute.ts`), como Desjarrete:
  a nivel 1 todos van a puños.
