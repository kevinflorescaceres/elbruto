/**
 * Al entrar, las novedades que este navegador no ha visto (`novedadesSinVer`).
 * Vive en `Pagina`: lo apagan el combate y /novedades con `sinNovedades`, y el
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
} from './novedades.js';
import { leerOpciones } from './opciones.js';

/**
 * Una vez por carga de la app como mucho. Sin almacen, marcarVista no guarda
 * nada y el modal saldria en cada pagina.
 */
let yaMostrado = false;

/** Los puntos de una entrada: los comparten el modal y /novedades. */
export function PuntosNovedad({ novedad }: { novedad: Novedad }) {
  return (
    <ul className="novedad-puntos">
      {novedad.puntos.map((p, i) => (
        <li key={i}>
          <span className={`novedad-tipo novedad-${p.tipo}`}>{ETIQUETA[p.tipo]}</span>
          <span>{p.texto}</span>
        </li>
      ))}
    </ul>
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

  const cerrar = () => dialogo.current?.close();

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
      <p className="apagado">
        {vista === null ? 'En qué anda el juego.' : 'Lo que ha cambiado desde tu última visita.'}
      </p>
      {entradas.map((n) => (
        <section key={n.fecha} className="novedad">
          <h3>{formatearFecha(n.fecha)}</h3>
          <PuntosNovedad novedad={n} />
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
