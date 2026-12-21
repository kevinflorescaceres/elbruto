# Manejo de armas: elegir qué se lleva, con qué se empieza y cuánto se rota

## Contexto

Los jugadores se sienten atrapados con un arma, y algunos piden botarla o terminar a puños. Medido con el motor 8
(400 peleones por nivel × 20 rivales, solo los que tienen 2 o más armas):

| Nivel | Misma arma inicial | Usa una sola en la pelea | Cambia con un arma en la mano |
|---|---|---|---|
| 5 | 98 % | 52 % | 0,2 % |
| 10 | 95 % | 43 % | 0,7 % |
| 20 | 94 % | 31 % | 1,3 % |

Causa: `run` empieza con `bestWeapon`, y `drawWeapon` vuelve a pedir la mejor, que es la que ya está en la mano, así
que ataca. La rotura baja solo lo hace más visible.

Resultado buscado: el jugador decide, y con varias armas la pelea varía sin que rotar sea una desventaja.

## Reglas

**Decididas por Kevin**
- **Llevar o dejar en casa** cada arma.
- **Arma de partida**: la mejor, al azar o una concreta.
- **Rotación** por peleón: «No la suelta», «A veces» (por defecto), «Cambia mucho».
- **Al rotar**, pesadas y largas caen al suelo y se pierden para esa pelea; rápidas y medias se guardan y pueden volver.
- **Sacar un arma ya no gasta el turno**: se saca y se ataca en la misma acción.
- **Puños**: se activan como un arma más y vienen desactivados. Activos, entran en el sorteo y en la rotación.

**Propuestas mías, a corregir si no convencen**
- Por defecto: todo se lleva, partida «la mejor», rotación «A veces», puños no. Vale también para los bots. Las armas
  nuevas se llevan solas, porque se guarda lo que se deja en casa y no lo que se lleva.
- «Al azar» reparte por igual entre lo que se lleva (más los puños si están activos).
- La rotación sortea entre las **otras** armas, con peso según `weaponScore`: las buenas salen más.
- Si el arma se rompe, se agota o te desarman, se saca la mejor que quede con el peso 60 de hoy, también con
  «No la suelta» y con los puños activos. En cambio, los puños elegidos (de partida o al rotar) cuentan como arma en
  mano y usan el peso de la rotación.
- Las arrojadizas se guardan con los tiros que les queden, como hoy.
- Si la partida elegida ya no se lleva, se usa la mejor.
- Sacar y atacar vale siempre, también tras quedarse sin arma.
- Vale al atacar, al defender y en 2v2. Se puede cambiar cuando se quiera.
- El ajuste es privado: el rival ve las armas que tienes, no cuáles llevas. Retratos y tarjetas no cambian.
- Las armas en casa siguen contando como tuyas al subir de nivel: no se vuelven a ofrecer.

## Datos

Una columna `manejo Json?` en `Brute` (nula = todo por defecto) y un campo opcional en el `Brute` del motor:

```ts
interface ManejoArmas {
  enCasa: string[];
  partida: string;                          // 'mejor' | 'azar' | id de arma | 'punos'   (PR 2)
  rotacion: 'nunca' | 'aveces' | 'mucho';   // (PR 2)
  punos: boolean;                           // (PR 2)
}
```

Opcional para que los snapshots antiguos sigan valiendo. Zod en `packages/shared`, con valores por defecto, para que
lo guardado por el PR 1 valga en el PR 2.

## PR 1: dejar armas en casa (sin motor nuevo)

Worktree `../elbruto-manejo-armas` desde `origin/main` (el `main` local va 8 commits atrás y tiene cambios sin commitear).

1. **Motor**: tipo en `types.ts`; en `brute.ts`, `normalizarManejo(brute, manejo)` (quita ids que no tiene) y
   `armasQueLleva(brute)`. `buildFighter` (`simulate.ts`) usa esta última. Sin `manejo` el resultado es idéntico:
   `simulate.dorado.test.ts` no cambia y `ENGINE_VERSION` tampoco.
2. **Servidor**: migración de Prisma; `toEngineBrute` (`db.ts`) pasa `manejo`, y con eso llega a 1v1 y 2v2.
   `GET` y `POST /api/brutes/:slug/manejo` con `loadOwnBrute`, siguiendo la ruta `/outfit` (`routes.ts`). El `POST`
   escribe solo esa columna. `toProfile` no lo expone.
3. **Web**: en la armería (`pages/Brute.tsx`), solo para el dueño, la `Cartela` de un arma que tiene muestra el
   interruptor «Llevar al combate», y la pieza en casa lleva una marca visible y texto para lector de pantalla. Se
   guarda al tocar, con aviso si falla. Sin ninguna, avisa: «Peleará a puños».

## PR 2: motor 9, partida y rotación

1. **`simulate.ts`**
   - `run`: arma inicial según `partida`. Solo «al azar» consume `rng`.
   - `act`: peso de `draw` con arma en mano según `rotacion`. Punto de partida: 0 / 12 / 30, frente a 60 de atacar
     (sin mañas ni lanzamiento, 0 % / 17 % / 33 % por turno). Los valores finales salen de medir.
   - `drawWeapon`: separar «reponer» (la mejor) de «rotar» (`weightedPick` con pesos enteros sobre las otras). Al
     rotar, larga o pesada emite `weaponLost` con `reason: 'soltada'` y sale del inventario; rápida o media se queda.
     Después, `attack()` en la misma acción.
   - `Combatant` distingue los puños elegidos de haberse quedado sin arma.
   - `ENGINE_VERSION` a 9 y nueva huella en `simulate.dorado.test.ts`.
2. **Evento**: `'soltada'` en `types.ts` y `packages/shared/src/fight.ts`. Se reutiliza `weaponLost`, no hay evento nuevo.
3. **Cliente**: `fightLines.ts` («suelta la Pica» en vez de «se le rompe»; `drawWeapon` a puños, «sigue a puños») y
   `fightScene.ts` (soltar es `toss`, sin «¡Crac!»; revisar que `repartirTiempo` dé tiempo a sacar y atacar en un
   turno). Leer antes `.claude/rules/combate.md` y `arte.md`.
4. **Web**: bajo la cuadrícula de armas, solo para el dueño, y los Puños con el mismo interruptor:

   ```
   Empieza con     [ La mejor ▾ ]      La mejor · Al azar · cada arma que lleva
   Cambia de arma  ( No la suelta ) (• A veces ) ( Cambia mucho )
   Las largas y pesadas caen al suelo al cambiar. Las demás se guardan.
   ```

   Con una sola pieza activa, los dos controles se desactivan y dicen por qué.
5. **Balance**: ampliar `balance.ts` / `sensacion.ts` para medir a niveles 5, 10, 15 y 20, con 2 o más armas:
   - «A veces» contra «No la suelta», el mismo peleón: 50 ± 3 %. «Cambia mucho»: 50 ± 5 %.
   - «A veces», nivel 10: usa una sola arma en menos del 25 % de las peleas (hoy 43 %).
   - Bandas de siempre, sobre todo armas y **Zancadilla**, que pierde valor si rearmarse es gratis.
   - Si no cuadra, ajustar por este orden: pesos de rotación, peso del sorteo por `weaponScore`, números del catálogo.
     Si solo cuadra cambiando una regla decidida arriba, parar y consultarlo.

## En los dos PR

- Entrada en `novedades.ts` y `ULTIMA_NOVEDAD`. Diseño de la armería con `/impeccable` y revisión con `ux-reviewer`.
  Los controles deben servir también cuando la armería pase a panel lateral.
- PR 2: `combate.md` §4.7, `.claude/rules/combate.md`, `docs/historia-motores.md` y textos del glosario afectados.
- La especificación se guarda en `docs/superpowers/specs/2026-12-21-manejo-armas-design.md`. Commits, push y PR, solo
  cuando Kevin lo pida.

**Fuera**: subir la rotura, botar el arma sin que el jugador lo pida, estrategias por rival, y soltarla según la vida.

## Verificación

- **Motor** (tests primero): sin `manejo`, misma huella en el PR 1; arma en casa nunca aparece en el log; todas en casa
  = puños; cada partida, con su caída a «la mejor»; «nunca» no rota pero sí repone; larga y pesada no vuelven, rápida y
  media sí; tiros conservados; a cada `drawWeapon` le sigue un ataque del mismo peleón en ese turno; 2v2; `validateLog`.
- **Servidor**: solo el dueño lee y escribe; ids ajenos se descartan; la pelea respeta el ajuste al atacar y al defender;
  la ficha pública no lo muestra.
- **Cliente**: tests de `fightLines` y `fightScene` para `soltada`; una repetición de motor 8 se ve igual que antes.
- `pnpm check` en ambos. En el PR 2, `pnpm balance` y, antes de cerrarlo, `pnpm balance --completo`.
- **Navegador**: `/dev/combate` para ver soltar, guardar y sacar con ataque; la armería a ancho de teléfono y de escritorio,
  con teclado; un e2e que deja un arma en casa, recarga y comprueba que sigue así.
