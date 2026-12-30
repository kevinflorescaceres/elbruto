/** El «?» junto al titulo de una tabla del dia: como se sube y que se gana. */
import { useState } from 'react';
import { ARMA_CAMPEON, ATAQUES_DE_TABLA, PUNTOS_PRECIO } from '@camorra/engine';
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
          <li>Cada ataque te da los mismos puntos que experiencia, también si pierdes.</li>
          <li>Si le ganas a uno del podio de hoy o de ayer, son {PUNTOS_PRECIO} puntos más.</li>
          <li>Cuentan las {ATAQUES_DE_TABLA} primeras y la gratis.</li>
          <li>El podio de hoy vale desde que hay tres en la tabla.</li>
          <li>Cuando ya le ganaste a uno, no te da más puntos ese día.</li>
          <li>Tienes que ganar al menos una para salir en la tabla.</li>
          <li>Si tienes varios peleones, entran los dos mejores.</li>
          <li>
            Los tres primeros llevan una cinta todo el día siguiente, y ese día tienen una pelea
            más.
          </li>
          <li>
            El primero se defiende ese día con la {ARMA_CAMPEON.name}, que no tiene nadie más.
          </li>
        </ul>
        <p>
          <EnlaceCerrando to="/como-se-juega#competencia">Ver todas las reglas</EnlaceCerrando>
        </p>
      </Modal>
    </>
  );
}
