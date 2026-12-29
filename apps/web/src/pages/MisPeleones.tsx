import { useState } from 'react';
import { Link } from 'react-router';
import { CrearAqui } from '../CrearPeleon.js';
import { EnlaceRecuperacion } from '../EnlaceRecuperacion.js';
import { Esqueleto } from '../Esqueleto.js';
import { porGuardar, quitarPendiente } from '../enlacesPendientes.js';
import { useLogros, useMe, usePendientes } from '../hooks.js';
import { Modal } from '../Modal.js';
import { Ayuda } from '../PistaToque.js';
import { Reclutados } from '../Reclutas.js';
import { Boton, Pagina, PuntoNovedad, useVolverAPortada } from '../ui.js';
import { MisPeleones } from './Home.js';

/** A los logros, con el punto si hay alguno por ver. Si no cargan, el enlace sigue. */
function EnlaceLogros() {
  const { data } = useLogros();
  const nuevos = data?.logros.some((l) => l.ganados.some((g) => g.nuevo)) ?? false;
  return (
    <Link to="/mis-logros" className="enlace-toque enlace-logros">
      Mis logros
      {nuevos && <PuntoNovedad texto="hay nuevos" />}
    </Link>
  );
}

/** Todos los tuyos, aunque sea uno, y los que entraron con su enlace. */
export function MisPeleonesPage() {
  const me = useMe();
  const pendientes = usePendientes();
  const volver = useVolverAPortada();
  const [creando, setCreando] = useState(false);
  const cabecera = { titulo: 'Mis peleones' };

  if (me.isPending)
    return (
      <Pagina esperando cabecera={cabecera}>
        <Esqueleto forma="lista" />
      </Pagina>
    );

  if (me.data === undefined)
    return (
      <Pagina cabecera={cabecera}>
        <p>No se han podido cargar tus peleones.</p>
        <Boton tipo="principal" onClick={() => void me.refetch()}>
          Reintentar
        </Boton>
      </Pagina>
    );

  const { brutes } = me.data;
  if (brutes.length === 0)
    return (
      <Pagina volver={volver} cabecera={cabecera}>
        <p>Todavía no tienes ninguno en este navegador.</p>
        <div className="fila">
          <Link to="/" className="boton principal">
            Haz el tuyo
          </Link>
          {me.data.account === null && <Link to="/cuenta">Entrar en tu cuenta</Link>}
        </div>
      </Pagina>
    );

  return (
    <Pagina volver={volver} cabecera={cabecera}>
      <div className="titulo-con-accion">
        <div className="con-ayuda">
          <Boton onClick={() => setCreando(true)}>Crear otro</Boton>
          <Ayuda
            nombre="Para qué sirve otro peleón"
            texto="Cada uno tiene sus propias peleas al día."
          />
        </div>
        <EnlaceLogros />
      </div>
      {/* Al crearlo lleva a la portada, que lo presenta y, sin cuenta, pide guardar su enlace. */}
      <Modal abierto={creando} alCerrar={() => setCreando(false)} titulo="Otro peleón" foco="campo">
        <CrearAqui titulo={null} aviso={null} />
      </Modal>
      <MisPeleones brutes={brutes} principal sinTitulo />
      {/* Sin cuenta ni enlace guardado no pueden pelear: como en la portada, se guarda aqui mismo. */}
      {porGuardar(pendientes, me.data).map((enlace) => (
        <EnlaceRecuperacion
          key={enlace.slug}
          enlace={enlace}
          onGuardado={() => quitarPendiente(enlace.slug)}
        />
      ))}
      <Reclutados />
    </Pagina>
  );
}
