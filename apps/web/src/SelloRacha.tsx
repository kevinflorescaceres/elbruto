import { selloDeRacha } from './rachas.js';

/**
 * Sello discreto de racha de victorias: «5 seguidas», en oro y madera, mas lleno en
 * cada escalon. No pinta nada sin racha visible ni con derrotas.
 */
export function SelloRacha({ racha }: { racha: number | null }) {
  const sello = selloDeRacha(racha);
  if (sello === null) return null;
  return (
    <span
      className="sello-racha"
      data-escalon={sello.escalon}
      role="img"
      aria-label={sello.etiqueta}
      title={sello.etiqueta}
    >
      <span aria-hidden="true">{racha} seguidas</span>
    </span>
  );
}
