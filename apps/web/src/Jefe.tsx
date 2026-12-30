/** El primero de un ranking historico, con su retrato en marco. */
import { Link } from 'react-router';
import type { Appearance } from '@camorra/engine';
import { Cara } from './Cara.js';
import { MarcoJefe, type FormaMarco } from './MarcoJefe.js';
import { segun } from './genero.js';
import { SelloRacha } from './SelloRacha.js';

export interface DatosJefe {
  /** El marco cuenta que logro es. */
  marco: FormaMarco;
  cartel: string;
  /** Lo que se cuenta y cuanto, por orden de importancia. */
  cifras: readonly (readonly [texto: string, valor: number | string])[];
}

export function Jefe({
  fila,
  mio,
  marco,
  cartel,
  cifras,
}: DatosJefe & {
  fila: { name: string; slug: string; appearance: Appearance; racha?: number | null };
  mio: boolean;
}) {
  return (
    <Link to={`/b/${fila.slug}`} className="jefe">
      <MarcoJefe forma={marco}>
        <Cara appearance={fila.appearance} slug={fila.slug} />
      </MarcoJefe>
      <div>
        <span className="jefe-puesto">
          <span className="cartel">{cartel}</span>
          <SelloRacha racha={fila.racha ?? null} />
          {mio && (
            <span className="sello-mio">
              {segun(fila.appearance.gender, 'Tu peleón', 'Tu peleona')}
            </span>
          )}
        </span>
        <h2>{fila.name}</h2>
        <dl>
          {cifras.map(([texto, valor]) => (
            <div key={texto}>
              <dt>{texto}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Link>
  );
}
