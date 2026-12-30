/**
 * El marco del primero de cada ranking historico. Lo que distingue un logro de otro es la silueta:
 * corona de laurel (mas ganadas), facones cruzados (los mas temidos) y escudo (nadie los baja).
 * El dibujo va en dos capas, detras y delante del retrato, en una caja de 160 x 160.
 */
import type { ReactNode } from 'react';
import { puntas } from './medallaNivel.js';

export type FormaMarco = 'laurel' | 'filos' | 'escudo';

/** Hojas de la rama derecha, de abajo arriba: [grados desde abajo, giro hacia fuera]. */
const HOJAS = [22, 40, 58, 76, 94, 112, 130].flatMap((g) => [
  [g, 34, 71],
  [g + 7, -30, 66],
]);

function Rama() {
  return (
    <>
      {HOJAS.map(([g = 0, giro = 0, r = 0]) => {
        const rad = (g * Math.PI) / 180;
        const x = 80 + r * Math.sin(rad);
        const y = 80 + r * Math.cos(rad);
        return (
          <path
            key={g}
            className="mj-oro"
            d="M0 9C-6 3-5-5 0-11 5-5 6 3 0 9Z"
            transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${90 - g + giro})`}
          />
        );
      })}
    </>
  );
}

/** Un facon de pie, con la punta arriba; se cruza girandolo sobre el centro. */
function Facon() {
  return (
    <>
      <path className="mj-metal" d="M73 124V6Q75-12 82-22 88-8 88 6V124Z" />
      <path className="mj-filete" d="M80 118V4" />
      <path className="mj-madera" d="M74 152H86L88 176Q80 184 72 176Z" />
      <path className="mj-filete" d="M74 162H86M73 170H87" />
      <path className="mj-oro" d="M62 147H98V155H62Z" />
    </>
  );
}

const OCTAGONO = 'M48 20H112L140 48V112L112 140H48L20 112V48Z';
const OCTAGONO_DENTRO = 'M53 32H107L128 53V107L107 128H53L32 107V53Z';
const ESCUDO = 'M80 5Q110 18 146 18V78Q146 126 80 156 14 126 14 78V18Q50 18 80 5Z';
const ESCUDO_DENTRO = 'M80 19Q107 30 133 31V77Q133 115 80 141 27 115 27 77V31Q53 30 80 19Z';

const DETRAS: Record<FormaMarco, ReactNode> = {
  laurel: null,
  filos: (
    <>
      <g transform="rotate(45 80 80)">
        <Facon />
      </g>
      <g transform="translate(160 0) scale(-1 1) rotate(45 80 80)">
        <Facon />
      </g>
    </>
  ),
  escudo: null,
};

const DELANTE: Record<FormaMarco, ReactNode> = {
  laurel: (
    <>
      <circle className="mj-aro-tinta" cx="80" cy="80" r="56" strokeWidth="14" />
      <circle className="mj-aro-madera" cx="80" cy="80" r="56" strokeWidth="9" />
      <circle className="mj-filo-oro" cx="80" cy="80" r="53" />
      <Rama />
      <g transform="translate(160 0) scale(-1 1)">
        <Rama />
      </g>
    </>
  ),
  filos: <path className="mj-madera" fillRule="evenodd" d={OCTAGONO + OCTAGONO_DENTRO} />,
  escudo: (
    <>
      <path className="mj-metal" fillRule="evenodd" d={ESCUDO + ESCUDO_DENTRO} />
      {[
        [21, 25],
        [139, 25],
        [20.5, 72],
        [139.5, 72],
        [36, 116],
        [124, 116],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} className="mj-oro" cx={x} cy={y} r="3.6" />
      ))}
      {/* Los golpes que aguanto. */}
      <path className="mj-filete" d="M135 40 145 48M136 48 143 53M16 92 27 86M96 13 101 24" />
    </>
  ),
};

export function MarcoJefe({ forma, children }: { forma: FormaMarco; children: ReactNode }) {
  return (
    <span className="marco-jefe" data-forma={forma} aria-hidden="true">
      <svg viewBox="0 0 160 160">{DETRAS[forma]}</svg>
      {children}
      <svg viewBox="0 0 160 160">
        {DELANTE[forma]}
        <g transform="translate(80 143)">
          <polygon className="mj-oro" points={puntas(12, 16, 13.5)} />
          <path className="mj-uno" d="M-6-4 0-9H4V5H7V9H-6V5H-1V-3L-6-1Z" />
        </g>
      </svg>
    </span>
  );
}
