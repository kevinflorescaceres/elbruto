/**
 * Al entrar, las novedades que este navegador no ha visto (`novedadesSinVer`).
 * Vive en `Pagina`: lo apagan el combate y /novedades con `sinAvisos`, y el
 * jugador desde /opciones. Cerrarlo de cualquier forma las da por vistas.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ETIQUETA,
  formatearFecha,
  leerVista,
  marcarVista,
  novedadesSinVer,
  type Novedad,
  type PuntoNovedad,
} from './novedades.js';
import { leerOpciones } from './opciones.js';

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
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  // Se calcula una vez al montar: lo que habia sin ver al entrar.
  const [vista] = useState(leerVista);
  const [{ entradas, hayMas }] = useState(() => novedadesSinVer(vista));

  useEffect(() => {
    if (yaMostrado || entradas.length === 0 || !leerOpciones().novedadesAlEntrar) return;
    yaMostrado = true;
    dialogo.current?.showModal();
    // El foco al titulo y arriba del todo: showModal lo manda al primer enlace, y
    // con varias entradas el modal se abria por el final.
    titulo.current?.focus();
    if (dialogo.current !== null) dialogo.current.scrollTop = 0;
  }, [entradas]);

  if (entradas.length === 0) return null;

  // La vista se guarda al pulsar, no solo en el evento close: ese llega en otra tarea, y
  // si la pagina esta ocupada y el jugador se va antes, el modal volvia a salir.
  const cerrar = () => {
    marcarVista();
    dialogo.current?.close();
  };

  return (
    <dialog
      ref={dialogo}
      className="novedades-modal"
      aria-labelledby="novedades-modal-titulo"
      onClose={() => {
        marcarVista();
        alCerrar();
      }}
    >
      <h2 id="novedades-modal-titulo" ref={titulo} tabIndex={-1}>
        Novedades
      </h2>
      <p className="apagado">Lo que ha cambiado desde tu última visita.</p>
      {entradas.map((n) => (
        <section key={n.fecha} className="novedad">
          <h3>{formatearFecha(n.fecha)}</h3>
          <CuerpoNovedad novedad={n} nivel={3} plegadas />
        </section>
      ))}
      <div className="novedades-modal-pie">
        <Link to="/novedades" onClick={cerrar}>
          {hayMas ? 'Ver el resto de novedades' : 'Ver todas las novedades'}
        </Link>
        <button type="button" className="boton principal" onClick={cerrar}>
          Entendido
        </button>
      </div>
      <p className="apagado novedades-modal-nota">
        Puedes dejar de verlas al entrar desde{' '}
        <Link to="/opciones" onClick={cerrar}>
          Opciones
        </Link>
        .
      </p>
    </dialog>
  );
}
