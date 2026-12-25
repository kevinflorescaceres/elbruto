/** El saludo de Navidad de Kevin: antes de las novedades y una vez (`navidad.ts`). */
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { createBrute } from '@camorra/engine';
import { Fighter } from './art/Fighter.js';
import { GORRO } from './art/Gorro.js';
import { Modal, useCerrarModal, useCerrarModalYa } from './Modal.js';
import { hayNovedad, leerVista } from './novedadesVista.js';
import { marcarSaludo } from './navidad.js';

const PASCUAL = createBrute('Pascual', 'male');
const APARIENCIA = { ...PASCUAL.appearance, beard: 4, hairColor: 4, clothColor: 7, clothColor2: 2 };

export function SaludoNavidad({ alCerrar }: { alCerrar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  useEffect(() => setAbierto(true), []);

  return (
    <Modal
      abierto={abierto}
      className="saludo-modal"
      titulo="¡Feliz Navidad!"
      alCerrar={() => {
        marcarSaludo();
        setAbierto(false);
        alCerrar();
      }}
      pie={<VerQueCambio />}
    >
      <div className="saludo-dibujo" aria-hidden="true">
        <Fighter
          appearance={APARIENCIA}
          slug={PASCUAL.slug}
          height={135}
          expresion="alegria"
          gorro={GORRO}
        />
      </div>
      <p>
        ¡Hola a todos! Para quienes no me conocen, soy Kevin, programador detrás de Camorra. Les
        dejo este mensaje para contarles que estoy trabajando harto para dejar Camorra lo más
        presentable posible en el corto plazo; así que si tú has jugado durante este periodo, en
        verdad te lo agradezco mucho.
      </p>
      <p>
        Como cambio navideño, tenemos una mejora al motor de peleas; y este vendrá con regalo. Si tu
        peleón es de nivel 3 o más, ya tiene un arma nueva. Desde el nivel 5, son dos. Si todavía no
        llega al 3, ahí le toca la suya.
      </p>
      <p>Nuevamente, gracias por jugar Camorra. Que pasen una linda Navidad con los suyos.</p>
      <p className="saludo-firma">Kevin</p>
    </Modal>
  );
}

/** Con novedades sin ver, cerrar ya las abre; si las vio, lleva a su pagina. */
function VerQueCambio() {
  const cerrar = useCerrarModal();
  const cerrarYa = useCerrarModalYa();
  const [pendientes] = useState(() => hayNovedad(leerVista()));
  return pendientes ? (
    <button type="button" className="boton principal" onClick={() => cerrar()}>
      Ver qué cambió
    </button>
  ) : (
    <Link to="/novedades" className="boton principal" onClick={cerrarYa}>
      Ver qué cambió
    </Link>
  );
}
