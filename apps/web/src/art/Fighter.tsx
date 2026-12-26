/**
 * El peleon dibujado como SVG normal, para la ficha. Comparte rutas y paleta
 * con el rig de Pixi del combate (PLAN.md fase 5: mismo personaje en los dos
 * sitios), pero sin arrastrar Pixi a esta pantalla.
 */
import { Fragment, memo } from 'react';
import { type Appearance } from '@camorra/engine';
import { segun } from '../genero.js';
import {
  capaDe,
  colorOf,
  GROSOR,
  lookDeFrente,
  lookFrom,
  pasoDeGiro,
  PUNO,
  TRAZO,
  weaponShapes,
  type Expresion,
  type Joint,
  type Look,
  type PartName,
  type Shape,
  type ArmaVista,
  type CabezaPorCapas,
} from './parts.js';
import { REST } from './poses.js';

export function Piezas({ shapes, colors }: { shapes: Shape[]; colors: Look['colors'] }) {
  return (
    <>
      {shapes.map((shape, i) => (
        <path
          key={i}
          d={shape.d}
          fill={shape.trazo === undefined ? colorOf(shape.fill, colors) : 'none'}
          stroke={
            shape.stroke === false
              ? 'none'
              : shape.trazo === undefined
                ? TRAZO
                : colorOf(shape.fill, colors)
          }
          strokeWidth={shape.stroke === false ? 0 : (shape.trazo ?? GROSOR)}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
    </>
  );
}

/**
 * La cabeza en sus capas. Con el gesto neutral lleva dos caras, ojos abiertos y
 * cerrados, que la animacion de `styles.css` alterna: el parpadeo es solo eso.
 */
function Cabeza({
  look,
  expresion,
  ritmo,
  cabeza = look.cabeza,
}: {
  look: Look;
  expresion: Expresion;
  ritmo: React.CSSProperties;
  /** Por defecto la de frente; el retrato del marcador pasa la de tres cuartos. */
  cabeza?: CabezaPorCapas;
}) {
  const { debajo, caras, encima } = cabeza;
  return (
    <>
      <Piezas shapes={debajo} colors={look.colors} />
      {expresion === 'neutral' ? (
        <>
          <g className="ojos-abiertos" style={ritmo}>
            <Piezas shapes={caras.neutral} colors={look.colors} />
          </g>
          <g className="ojos-cerrados" style={ritmo}>
            <Piezas shapes={caras.parpadeo} colors={look.colors} />
          </g>
        </>
      ) : (
        <Piezas shapes={caras[expresion]} colors={look.colors} />
      )}
      <Piezas shapes={encima} colors={look.colors} />
    </>
  );
}

interface Props {
  appearance: Appearance;
  /** Necesario para derivar los campos que no esten guardados (§1.3). */
  slug: string;
  /** Categoria y alcance del arma en la mano. Sin arma, los punos. */
  weapon?: ArmaVista;
  height?: number;
  /**
   * El gesto. Con `neutral` (por defecto) parpadea de vez en cuando, salvo con
   * menos movimiento (lo corta `styles.css`).
   */
  expresion?: Expresion;
  /**
   * `busto`: de la cintura para arriba, para una tarjeta. El tamano lo pone el CSS
   * del hueco, y lo que sobresale (la punta de un arma larga) se corta en el marco.
   */
  encuadre?: 'entero' | 'busto';
  /** Encima de la cabeza, en sus coordenadas (`Gorro.tsx`). */
  gorro?: React.ReactNode;
}

/**
 * Ritmo del parpadeo segun el nombre: si todos parpadearan a la vez, una fila
 * de peleones en la arena se veria como un solo muneco repetido.
 */
function ritmoDeParpadeo(slug: string): React.CSSProperties {
  let h = 0;
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const duracion = 4.2 + (h % 13) / 10;
  return {
    animationDuration: `${duracion}s`,
    animationDelay: `-${((h >>> 4) % 40) / 10}s`,
  };
}

export { armaVisible } from './parts.js';

/**
 * Con `memo`: abrir o cerrar algo encima (la arena) repinta la pagina de debajo, y rehacer
 * todos sus dibujos paraba el telefono lo que dura el cierre: el modal se iba de golpe.
 */
export const Fighter = memo(function Fighter({
  appearance,
  slug,
  weapon,
  height = 150,
  expresion = 'neutral',
  encuadre = 'entero',
  gorro,
}: Props) {
  const busto = encuadre === 'busto';
  const look = lookDeFrente(appearance, slug);
  const hijos = new Map<PartName | null, Joint[]>();
  for (const part of look.rig) {
    const lista = hijos.get(part.parent) ?? [];
    lista.push(part);
    hijos.set(part.parent, lista);
  }

  // La misma capa que en el combate, con el torso de frente: los dos brazos por
  // delante del torso, que se pinta antes que sus hijos.
  const orden = (a: Joint, b: Joint): number => capaDe(a.name) - capaDe(b.name);

  // El puno siempre: sin mano, el arma parece flotar al lado del cuerpo.
  const arma = weapon === undefined ? [] : weaponShapes(weapon);

  const render = (name: PartName): React.ReactNode => {
    const part = look.rig.find((p) => p.name === name);
    if (part === undefined) return null;
    const pose = REST.parts[name] ?? {};
    const x = part.at[0] + (pose.x ?? 0);
    const y = part.at[1] + (pose.y ?? 0);
    const shapes = look.parts[name];

    return (
      <g key={name} transform={`translate(${x} ${y}) rotate(${((pose.rot ?? 0) * 180) / Math.PI})`}>
        {name === 'head' ? (
          <>
            <Cabeza look={look} expresion={expresion} ritmo={ritmoDeParpadeo(slug)} />
            {gorro}
          </>
        ) : (
          shapes !== undefined && <Piezas shapes={shapes} colors={look.colors} />
        )}
        {name === 'forearmFront' && (
          <g transform="translate(0 16) rotate(-20)">
            <Piezas shapes={arma} colors={look.colors} />
            <Piezas shapes={PUNO} colors={look.colors} />
          </g>
        )}
        {(hijos.get(name) ?? []).sort(orden).map((hijo) => (
          <Fragment key={hijo.name}>{render(hijo.name)}</Fragment>
        ))}
      </g>
    );
  };

  return (
    <svg
      viewBox={busto ? '-37 -129 74 100' : '-58 -128 116 136'}
      preserveAspectRatio={busto ? 'xMidYMax meet' : undefined}
      height={busto ? undefined : height}
      role="img"
      aria-label={segun(appearance.gender, 'Retrato del peleón', 'Retrato de la peleona')}
      style={{ display: 'block', overflow: busto ? 'hidden' : 'visible' }}
    >
      {render('hips')}
    </svg>
  );
});

/**
 * Solo la cabeza, a tres cuartos (el giro del combate), para el marcador del
 * 2v2. Mira a la derecha; `espejo` la vuelve hacia la izquierda, para el lado B.
 * Las mismas capas que el cuerpo entero: no hay rutas propias que mantener.
 */
export const CabezaRetrato = memo(function CabezaRetrato({
  appearance,
  slug,
  espejo = false,
  expresion = 'neutral',
  size = 40,
}: {
  appearance: Appearance;
  slug: string;
  espejo?: boolean;
  expresion?: Expresion;
  size?: number;
}) {
  const look = lookFrom(appearance, slug);
  const cabeza = look.cabezas[pasoDeGiro(0.5)] ?? look.cabeza;
  return (
    <svg
      viewBox="-30 -62 60 66"
      width={size}
      height={size}
      aria-hidden="true"
      style={{ display: 'block', overflow: 'visible' }}
    >
      <g transform={espejo ? 'scale(-1 1)' : undefined}>
        <Cabeza look={look} expresion={expresion} ritmo={ritmoDeParpadeo(slug)} cabeza={cabeza} />
      </g>
    </svg>
  );
});
