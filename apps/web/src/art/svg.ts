/**
 * El peleon como texto SVG, sin DOM ni React: lo usan las hojas de contacto
 * (`preview.ts`) y la imagen de vista previa de cada combate (`ogCombate.ts`),
 * que el servidor rasteriza. Es el mismo montaje que `Fighter.tsx` y `pixiRig.ts`.
 */
import {
  botaEspejada,
  capaDe,
  colorOf,
  estaTumbado,
  GROSOR,
  hombrosGirados,
  MANO,
  pasoDeGiro,
  profundidad,
  PUNO,
  TRAZO,
  weaponShapes,
  type ArmaVista,
  type Expresion,
  type Look,
  type PartName,
  type Shape,
} from './parts.js';
import { REST, type Frame } from './poses.js';

export const shapesToSvg = (shapes: Shape[], colors: Look['colors']): string =>
  shapes
    .map(
      (s) =>
        `<path d="${s.d}" fill="${s.trazo === undefined ? colorOf(s.fill, colors) : 'none'}"` +
        (s.stroke === false
          ? ' stroke="none"'
          : ` stroke="${s.trazo === undefined ? TRAZO : colorOf(s.fill, colors)}"` +
            ` stroke-width="${s.trazo ?? GROSOR}" stroke-linejoin="round" stroke-linecap="round"`) +
        '/>',
    )
    .join('');

/** Lo que el giro del torso corre en x el hombro de un brazo (0 para lo demas). */
function hombroCorrido(look: Look, part: PartName, giro: number): number {
  if (part !== 'armFront' && part !== 'armBack') return 0;
  const en = (name: PartName) => look.rig.find((p) => p.name === name)?.at[0] ?? 0;
  const corrido = hombrosGirados(en('armFront'), en('armBack'), giro);
  return part === 'armFront' ? corrido.delante : corrido.atras;
}

/** Donde y con que giro va una parte en una pose. La portada solo mueve esto entre dibujos. */
export function transformDe(look: Look, frame: Frame, part: PartName): string {
  const at = look.rig.find((p) => p.name === part)?.at ?? [0, 0];
  const pose = { ...REST.parts[part], ...frame.parts[part] };
  // Como en `colocarHombros` (pixiRig.ts): el giro del torso lleva los hombros.
  const x = at[0] + (pose.x ?? 0) + hombroCorrido(look, part, frame.parts.torso?.giro ?? 0);
  const y = at[1] + (pose.y ?? 0);
  return `translate(${x} ${y}) rotate(${((pose.rot ?? 0) * 180) / Math.PI})${botaEspejada(part, frame.parts.hips?.tumbado ?? 0) ? ' scale(-1 1)' : ''}`;
}

/** La mano del arma, dentro del antebrazo de delante. */
export const manoDe = (frame: Frame): string =>
  `translate(0 16) rotate(${((MANO + (frame.parts.forearmFront?.muneca ?? 0)) * 180) / Math.PI})`;

/** Dibuja el rig en una pose concreta, con un `Look` ya montado. */
export function figuraDe(
  look: Look,
  frame: Frame,
  weapon?: ArmaVista,
  cara: Expresion = 'neutral',
): string {
  const arma = weapon === undefined ? [] : weaponShapes(weapon);

  const render = (part: PartName): string => {
    const spec = look.rig.find((p) => p.name === part);
    if (spec === undefined) return '';
    const pose = { ...REST.parts[part], ...frame.parts[part] };
    // La misma profundidad que `pixiRig.ts`: la forma propia de una parte va a
    // su altura de Z_ORDER entre sus hijos, y cada hijo a la de `capaDe`, que
    // mueve los brazos de capa con el giro del torso (enroscado, el de atras
    // pasa por detras del torso).
    // La cabeza gira con el torso: el paso lo da la pose del torso.
    const pasoTorso = pasoDeGiro(frame.parts.torso?.giro ?? REST.parts.torso?.giro ?? 0);
    // Tumbado, a un cuarto (`Look.cuarto`), como en el rig.
    const cabeza = estaTumbado(frame.parts.hips?.tumbado ?? 0)
      ? look.cuarto
      : look.cabezas[pasoTorso];
    const propias =
      part === 'torso'
        ? look.torsos[pasoDeGiro(pose.giro ?? 0)]
        : part === 'head' && cabeza !== undefined
          ? [...cabeza.debajo, ...cabeza.caras[cara], ...cabeza.encima]
          : look.parts[part];
    const capas = [
      ...(propias === undefined
        ? []
        : [{ z: profundidad(part), svg: shapesToSvg(propias, look.colors) }]),
      ...look.rig
        .filter((p) => p.parent === part)
        .map((h) => ({
          z: capaDe(h.name, frame.parts.torso?.giro ?? 0, frame.parts.hips?.tumbado ?? 0),
          svg: render(h.name),
        })),
    ].sort((a, b) => a.z - b.z);
    return (
      `<g data-parte="${part}" transform="${transformDe(look, frame, part)}">` +
      capas.map((c) => c.svg).join('') +
      (part === 'forearmFront'
        ? `<g data-parte="mano" transform="${manoDe(frame)}"><g transform="translate(${-(pose.empuna ?? 0)} 0)">${shapesToSvg(arma, look.colors)}</g>${shapesToSvg(PUNO, look.colors)}</g>`
        : '') +
      '</g>'
    );
  };

  return render('hips');
}
