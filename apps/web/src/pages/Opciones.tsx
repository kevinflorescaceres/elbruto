import { useState } from 'react';
import { AvisarPeleas } from '../AvisarPeleas.js';
import { guardarOpciones, leerOpciones } from '../opciones.js';
import { Modal, useCerrarModal } from '../Modal.js';

function Listo() {
  const cerrar = useCerrarModal();
  return (
    <button type="button" className="boton principal" onClick={() => cerrar()}>
      Listo
    </button>
  );
}

/**
 * Opciones sin cuenta: se guardan en este navegador, al marcarlas. Un modal encima de lo que se
 * este viendo (main.tsx), con su direccion.
 */
export function OpcionesEncima({ abierto, alCerrar }: { abierto: boolean; alCerrar: () => void }) {
  const [opciones, setOpciones] = useState(leerOpciones);

  return (
    <Modal
      abierto={abierto}
      alCerrar={alCerrar}
      titulo="Opciones"
      bajada="Se guardan al marcarlas. No hace falta cuenta."
      pie={<Listo />}
    >
      <label className="ajuste">
        <input
          type="checkbox"
          checked={opciones.novedadesAlEntrar}
          onChange={(e) => {
            const nuevas = { ...opciones, novedadesAlEntrar: e.target.checked };
            setOpciones(nuevas);
            guardarOpciones(nuevas);
          }}
        />
        <span>
          <strong>Mostrar las novedades al entrar</strong>
          <span className="apagado">
            Cuando haya algo nuevo que no hayas visto, te lo contamos en una ventana al entrar.
          </span>
        </span>
      </label>
      <label className="ajuste">
        <input
          type="checkbox"
          checked={opciones.peleasAlEntrar}
          onChange={(e) => {
            const nuevas = { ...opciones, peleasAlEntrar: e.target.checked };
            setOpciones(nuevas);
            guardarOpciones(nuevas);
          }}
        />
        <span>
          <strong>Avisarme de las peleas que tuve mientras no estaba</strong>
          <span className="apagado">
            Si otros jugadores atacaron a tus peleones, te lo contamos en una ventana al entrar.
          </span>
        </span>
      </label>
      <label className="ajuste">
        <input
          type="checkbox"
          checked={opciones.carruselRivales}
          onChange={(e) => {
            const nuevas = { ...opciones, carruselRivales: e.target.checked };
            setOpciones(nuevas);
            guardarOpciones(nuevas);
          }}
        />
        <span>
          <strong>Elegir rival deslizando tarjetas</strong>
          <span className="apagado">
            En el celular, un rival grande cada vez, con sus armas, sus cifras junto a las tuyas y
            cómo te ha ido contra él. Sin marcar, la lista de siempre.
          </span>
        </span>
      </label>
      <AvisarPeleas modo="casilla" />
    </Modal>
  );
}
