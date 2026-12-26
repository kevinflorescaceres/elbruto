import { useEffect, useRef, useState } from 'react';
import type { Appearance } from '@camorra/engine';
import { Fighter } from './art/Fighter.js';
import type { Expresion } from './art/parts.js';

/** La cara de un peleon en un recuadro, para una fila. El nombre va siempre al lado. */
export function Cara({
  appearance,
  slug,
  expresion,
  alVerse = false,
}: {
  appearance: Appearance;
  slug: string;
  expresion?: Expresion;
  /** En una lista larga: no se dibuja hasta que se acerca a la pantalla. El recuadro ya ocupa. */
  alVerse?: boolean;
}) {
  const hueco = useRef<HTMLSpanElement>(null);
  const [dibujada, setDibujada] = useState(!alVerse);
  useEffect(() => {
    if (dibujada || hueco.current === null) return;
    const vigia = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) setDibujada(true);
      },
      { rootMargin: '100px 0px' },
    );
    vigia.observe(hueco.current);
    return () => vigia.disconnect();
  }, [dibujada]);
  return (
    <span ref={hueco} className="cara" aria-hidden="true">
      {dibujada && (
        <Fighter appearance={appearance} slug={slug} expresion={expresion} encuadre="busto" />
      )}
    </span>
  );
}
