import type { Appearance } from '@camorra/engine';
import { Fighter } from './art/Fighter.js';

/** La cara de un peleon en un recuadro, para una fila. El nombre va siempre al lado. */
export function Cara({ appearance, slug }: { appearance: Appearance; slug: string }) {
  return (
    <span className="cara" aria-hidden="true">
      <Fighter appearance={appearance} slug={slug} encuadre="busto" />
    </span>
  );
}
