import type { Me } from '@camorra/shared';
import { Palotes } from './Palotes.js';
import { textoRacha } from './portada.js';

/** Los dias seguidos peleando, a palotes; si hoy falta, el suyo en sombra. */
export function RachaDias({ dias }: { dias: Me['dias'] }) {
  const { seguidos, jugoHoy } = dias;
  return (
    <p className="racha-dias">
      {seguidos > 0 && <Palotes llenos={seguidos} hasta={jugoHoy ? seguidos : seguidos + 1} />}
      <span>{textoRacha(dias)}</span>
    </p>
  );
}
