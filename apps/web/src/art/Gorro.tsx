/**
 * El gorro del saludo de Navidad, en las coordenadas de la cabeza (`CALOTA` en `parts.ts`).
 * Es un adorno de ese modal, no ropa del juego: por eso no esta en `parts.ts` ni en el rig.
 */
import { GROSOR, TRAZO } from './parts.js';

const ROJO = '#a8322d';
const ROJO_HONDO = '#7f2320';
const LANA = '#f7efdc';

export const GORRO = (
  <g stroke={TRAZO} strokeWidth={GROSOR} strokeLinejoin="round" strokeLinecap="round">
    <path
      d="M -18 -33 Q -17 -55 1 -60 Q 20 -63 29 -42 Q 20 -48 15 -46 Q 18 -40 18 -33 Z"
      fill={ROJO}
    />
    <path d="M 15 -46 Q 10 -51 4 -51" fill="none" stroke={ROJO_HONDO} />
    <circle cx="29" cy="-39" r="5.5" fill={LANA} />
    <path
      d="M -19 -37 Q 0 -42 19 -37 Q 23 -35.5 22 -31.5 Q 21 -28 17 -29 Q 0 -33 -17 -29 Q -21 -28 -22 -31.5 Q -23 -35.5 -19 -37 Z"
      fill={LANA}
    />
  </g>
);
