/** Los que entraron con el enlace de un peleon tuyo: la seccion de /mis-peleones y la lista corta de la ficha. */
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { Recluta } from '@camorra/shared';
import { api } from './api.js';
import { armaVisible, Fighter } from './art/Fighter.js';
import { segun } from './genero.js';
import { EnlaceCerrando } from './Modal.js';
import { Boton, record } from './ui.js';

const useReclutas = () => useQuery({ queryKey: ['reclutas'], queryFn: api.reclutas });

/** Cuantos se nombran en la ficha; el resto, en /mis-peleones. */
const EN_LA_FICHA = 6;

function TarjetaRecluta({ recluta }: { recluta: Recluta }) {
  return (
    <Link to={`/b/${recluta.slug}`} className="tarjeta tarjeta-peleon enlace-ficha">
      <div className="ficha-mini">
        <Fighter
          appearance={recluta.appearance}
          slug={recluta.slug}
          weapon={armaVisible(recluta.weapons)}
          height={64}
        />
        <div>
          <strong className="enlace-ficha-nombre">{recluta.name}</strong>
          <div className="apagado">
            Nivel {recluta.level} · {record(recluta.wins, recluta.losses)}
          </div>
          <div className="apagado">
            {segun(recluta.appearance.gender, 'Lo', 'La')} reclutó {recluta.master.name}
          </div>
        </div>
      </div>
    </Link>
  );
}

export function Reclutados() {
  const { data, isError, refetch } = useReclutas();
  return (
    <section className="portada-seccion" aria-labelledby="reclutados-titulo">
      <h2 id="reclutados-titulo">Reclutados</h2>
      {isError ? (
        <div className="fila">
          <span>No se han podido cargar tus reclutados.</span>
          <Boton onClick={() => void refetch()}>Reintentar</Boton>
        </div>
      ) : data === undefined ? (
        <p className="apagado">Cargando…</p>
      ) : data.reclutas.length === 0 ? (
        <p className="apagado">
          Todavía no has reclutado a nadie. El enlace para invitar está en la ficha de cada peleón.
        </p>
      ) : (
        <div className="lista-peleones">
          {data.reclutas.map((r) => (
            <TarjetaRecluta key={r.slug} recluta={r} />
          ))}
        </div>
      )}
    </section>
  );
}

/** En el modal de reclutar, junto al recuento: si falla o aun carga, el recuento ya esta. */
export function ReclutasDe({ slug }: { slug: string }) {
  const { data } = useReclutas();
  const suyos = data?.reclutas.filter((r) => r.master.slug === slug) ?? [];
  if (suyos.length === 0) return null;
  return (
    <ul className="reclutas-de" aria-label="Reclutados">
      {suyos.slice(0, EN_LA_FICHA).map((r) => (
        <li key={r.slug}>
          <EnlaceCerrando to={`/b/${r.slug}`}>
            {r.name} (nivel {r.level})
          </EnlaceCerrando>
        </li>
      ))}
      {suyos.length > EN_LA_FICHA && (
        <li>
          <EnlaceCerrando to="/mis-peleones">Ver los {suyos.length}</EnlaceCerrando>
        </li>
      )}
    </ul>
  );
}
