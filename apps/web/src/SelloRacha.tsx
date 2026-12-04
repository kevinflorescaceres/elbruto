import { selloDeRacha } from './rachas.js';

/** Sello discreto de racha de victorias. No pinta nada sin racha visible. */
export function SelloRacha({ racha }: { racha: number | null }) {
  const sello = selloDeRacha(racha);
  if (sello === null) return null;
  return (
    <span
      className="sello-racha"
      data-escalon={sello.escalon}
      role="img"
      aria-label={sello.etiqueta}
    >
      <span aria-hidden="true">{racha}</span>
    </span>
  );
}
