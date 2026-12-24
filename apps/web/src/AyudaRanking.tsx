/** El «?» junto al titulo de una tabla del dia: como se sube y que se gana. */
import { useState } from 'react';
import { ATAQUES_DE_TABLA } from '@camorra/engine';
import { EnlaceCerrando, Modal } from './Modal.js';

export function AyudaRanking() {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        className="ayuda-abrir"
        aria-label="Cómo se sube en la tabla"
        aria-haspopup="dialog"
        onClick={() => setAbierto(true)}
      />
      <Modal
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo="Cómo se sube"
        className="modal-hoja que-hace"
      >
        <ul className="ayuda-ranking">
          <li>Gana el que gane más peleas en el día. Solo cuentan las que atacas tú.</li>
          <li>Cuentan las {ATAQUES_DE_TABLA} primeras y la gratis.</li>
          <li>No sirve ganarle dos veces al mismo, cuenta una sola.</li>
          <li>Si tienes varios peleones, entran los dos mejores.</li>
          <li>Los tres primeros llevan una cinta todo el día siguiente.</li>
        </ul>
        <p>
          <EnlaceCerrando to="/como-se-juega#competencia">Ver todas las reglas</EnlaceCerrando>
        </p>
      </Modal>
    </>
  );
}
