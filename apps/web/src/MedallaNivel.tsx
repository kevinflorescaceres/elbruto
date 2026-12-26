/**
 * El nivel de un peleon en una medalla cuya silueta cambia mientras sube (`medallaNivel.ts`). A 24 px
 * no se ve el detalle: lo que distingue una de otra es la forma.
 */
import type { ReactNode } from 'react';
import { formaDe, puntas, type FormaMedalla } from './medallaNivel.js';

const ESCUDO = 'M-9.5 -9.5 0 -11.2 9.5 -9.5V1Q9.5 7.5 0 11.2 -9.5 7.5 -9.5 1Z';
const ESTRELLA = puntas(8, 11.6, 8.6);

const DIBUJO: Record<FormaMedalla, ReactNode> = {
  disco: <circle className="medalla-base" r="10" />,
  hexagono: <polygon className="medalla-base" points={puntas(6, 11.2)} />,
  octagono: (
    <>
      <polygon className="medalla-base" points={puntas(8, 11.2, 11.2, -67.5)} />
      <polygon className="medalla-filete" points={puntas(8, 9, 9, -67.5)} />
    </>
  ),
  escudo: <path className="medalla-base" d={ESCUDO} />,
  'escudo-dorado': (
    <>
      <path className="medalla-base dorada" d={ESCUDO} />
      <path className="medalla-cara" d={ESCUDO} transform="scale(0.78)" />
    </>
  ),
  estrella: (
    <>
      <polygon className="medalla-base" points={ESTRELLA} />
      <circle className="medalla-cara" r="7.8" />
    </>
  ),
  'estrella-dorada': (
    <>
      <polygon className="medalla-base dorada" points={ESTRELLA} />
      <circle className="medalla-cara" r="7.8" />
    </>
  ),
  sol: (
    <>
      <polygon className="medalla-base dorada" points={puntas(14, 11.8, 9)} />
      <circle className="medalla-cara" r="7.8" />
    </>
  ),
};

export function MedallaNivel({ nivel }: { nivel: number }) {
  const rotulo = `Nivel ${nivel}`;
  return (
    <span className="medalla-nivel" role="img" aria-label={rotulo} title={rotulo}>
      <svg viewBox="-12.5 -12.5 25 25" aria-hidden="true">
        {DIBUJO[formaDe(nivel)]}
        <text y="4">{nivel}</text>
      </svg>
    </span>
  );
}
