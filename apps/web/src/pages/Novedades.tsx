import { useEffect } from 'react';
import { Pagina, useVolverAPortada } from '../ui.js';
import { Opinar } from '../Opinar.js';
import { NOVEDADES, formatearFecha } from '../novedades.js';
import { marcarVista } from '../novedadesVista.js';
import { CuerpoNovedad } from '../NovedadesModal.js';

/** Lo que cambio, de lo mas nuevo a lo mas viejo. Verla apaga el punto de la barra. */
export function NovedadesPage() {
  const volver = useVolverAPortada();
  useEffect(() => {
    marcarVista();
  }, []);

  return (
    <Pagina volver={volver} cabecera={{ titulo: 'Novedades' }} sinAvisos>
      {NOVEDADES.map((n) => (
        <section key={n.fecha} className="novedad">
          <h2>{formatearFecha(n.fecha)}</h2>
          <CuerpoNovedad novedad={n} nivel={2} />
        </section>
      ))}
      {/* El boton monta un <dialog>: no puede ir dentro de un <p>. */}
      <div className="novedad-reportar">
        <p>¿Una idea, un fallo, algo que no te convence? Cuéntanoslo.</p>
        <Opinar />
      </div>
    </Pagina>
  );
}
