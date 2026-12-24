/** El «?» junto al titulo de una tabla del dia: como se sube y que se gana. */
import { useState } from 'react';
import { ATAQUES_DE_TABLA } from '@camorra/engine';
import { Modal } from './Modal.js';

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
          <li>Cuentan las peleas que ganas atacando, una por rival.</li>
          <li>Valen tus {ATAQUES_DE_TABLA} primeras y la gratis.</li>
          <li>Si hay empate, va primero quien venció a rivales de más nivel que el suyo.</li>
          <li>Entran tus dos mejores peleones.</li>
          <li>Los tres primeros llevan una cinta todo el día siguiente.</li>
        </ul>
      </Modal>
    </>
  );
}
