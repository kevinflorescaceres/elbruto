/**
 * Al entrar, las novedades que este navegador no ha visto (`novedadesSinVer`).
 * Lo baja `NovedadesAlEntrar`, que vive en `Pagina`: lo apagan el combate y /novedades con `sinAvisos`, y el
 * jugador desde /opciones. Cerrarlo de cualquier forma las da por vistas.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  ETIQUETA,
  formatearFecha,
  novedadesSinVer,
  type Novedad,
  type PuntoNovedad,
} from './novedades.js';
import { leerVista, marcarVista } from './novedadesVista.js';
import { Modal, useCerrarModal, useCerrarModalYa } from './Modal.js';

/** Una vez por carga de la app como mucho: cada pagina monta su `Pagina`. */
let yaMostrado = false;

function Puntos({ puntos }: { puntos: readonly PuntoNovedad[] | undefined }) {
  if (puntos === undefined || puntos.length === 0) return null;
  return (
    <ul className="novedad-puntos">
      {puntos.map((p, i) => (
        <li key={i}>
          <span className={`novedad-tipo novedad-${p.tipo}`}>{ETIQUETA[p.tipo]}</span>
          <span>
            {p.sujeto !== undefined && <strong>{p.sujeto}: </strong>}
            {p.texto}
          </span>
        </li>
      ))}
    </ul>
  );
}

type Titulo = 'h3' | 'h4' | 'h5';
const TITULO: Record<number, Titulo> = { 3: 'h3', 4: 'h4', 5: 'h5' };

/**
 * Lo que trae una entrada: titulo, puntos sueltos, categorias y cierre. Lo comparten
 * el modal y /novedades. `nivel` es el del titulo de la fecha (h2 en la pagina, h3
 * en el modal), para que el lector navegue por titulos. En el modal las categorias
 * van plegadas (`plegadas`): un cambio de motor son unos 25 puntos y lo llenaba.
 */
export function CuerpoNovedad({
  novedad,
  nivel,
  plegadas = false,
}: {
  novedad: Novedad;
  nivel: 2 | 3;
  plegadas?: boolean;
}) {
  const Titulo = TITULO[nivel + 1] ?? 'h4';
  const TituloCategoria = TITULO[novedad.titulo === undefined ? nivel + 1 : nivel + 2] ?? 'h5';
  return (
    <>
      {novedad.titulo !== undefined && <Titulo className="novedad-titulo">{novedad.titulo}</Titulo>}
      <Puntos puntos={novedad.puntos} />
      {novedad.categorias?.map((c) =>
        plegadas ? (
          <details key={c.titulo} className="novedad-categoria">
            <summary>
              {c.titulo} <span className="novedad-cuenta">({c.puntos.length})</span>
            </summary>
            <Puntos puntos={c.puntos} />
          </details>
        ) : (
          <section key={c.titulo} className="novedad-categoria">
            <TituloCategoria className="novedad-categoria-titulo">{c.titulo}</TituloCategoria>
            <Puntos puntos={c.puntos} />
          </section>
        ),
      )}
      {novedad.cierre !== undefined && <p className="novedad-cierre">{novedad.cierre}</p>}
    </>
  );
}

export function NovedadesModal({ alCerrar }: { alCerrar: () => void }) {
  // Se calcula una vez al montar: lo que habia sin ver al entrar.
  const [vista] = useState(leerVista);
  const [{ entradas, hayMas }] = useState(() => novedadesSinVer(vista));
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    if (yaMostrado || entradas.length === 0) return;
    yaMostrado = true;
    setAbierto(true);
  }, [entradas]);

  if (entradas.length === 0) return null;

  return (
    <Modal
      abierto={abierto}
      className="novedades-modal"
      titulo="Novedades"
      bajada="Lo que ha cambiado desde tu última visita."
      alCerrar={() => {
        // Se guarda al cerrar de cualquier forma, tambien si se recarga a medias (ver Modal).
        marcarVista();
        setAbierto(false);
        alCerrar();
      }}
      pie={<PieNovedades hayMas={hayMas} />}
    >
      {entradas.map((n) => (
        <section key={n.fecha} className="novedad">
          <h3>{formatearFecha(n.fecha)}</h3>
          <CuerpoNovedad novedad={n} nivel={3} plegadas />
        </section>
      ))}
      <p className="novedades-modal-nota">
        Puedes dejar de verlas al entrar desde{' '}
        <EnlaceCerrando to="/opciones">Opciones</EnlaceCerrando>.
      </p>
    </Modal>
  );
}

/** Un enlace que cierra el modal antes de navegar: si no, el cierre se pierde al desmontar. */
function EnlaceCerrando({ to, children }: { to: string; children: ReactNode }) {
  const cerrar = useCerrarModalYa();
  return (
    <Link to={to} onClick={cerrar}>
      {children}
    </Link>
  );
}

function PieNovedades({ hayMas }: { hayMas: boolean }) {
  const cerrar = useCerrarModal();
  return (
    <>
      <EnlaceCerrando to="/novedades">
        {hayMas ? 'Ver el resto de novedades' : 'Ver todas las novedades'}
      </EnlaceCerrando>
      <button type="button" className="boton principal" onClick={() => cerrar()}>
        Entendido
      </button>
    </>
  );
}
