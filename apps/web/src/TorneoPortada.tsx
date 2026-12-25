/** Lo del torneo en la portada de quien ya juega: una linea que lleva a /torneo. */
import { Link } from 'react-router';
import { DibujoCopa } from './Copa.js';
import { useTorneo } from './hooks.js';
import { lineaPortada } from './torneo.js';

export function TorneoPortada() {
  // Se pide aparte: la portada no lo espera.
  const { data, isError } = useTorneo();
  // Sin nada que contar, tampoco el hueco.
  if (data === undefined && isError) return null;
  const texto = data === undefined ? null : lineaPortada(data);
  return (
    <p className="torneo-portada">
      {texto !== null && (
        <Link to="/torneo">
          <DibujoCopa />
          <span>
            {!texto.startsWith('Torneo') && <span className="solo-lector">Torneo: </span>}
            {texto}
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      )}
    </p>
  );
}
