import { useEffect } from 'react';
import { Pagina, useVolverAPortada } from '../ui.js';
import { Opinar } from '../Opinar.js';
import { NOVEDADES, formatearFecha, marcarVista } from '../novedades.js';
import { PuntosNovedad } from '../NovedadesModal.js';

/** Lo que cambio, de lo mas nuevo a lo mas viejo. Verla apaga el punto de la barra. */
export function NovedadesPage() {
  const volver = useVolverAPortada();
  useEffect(() => {
    marcarVista();
  }, []);

  return (
    <Pagina volver={volver} cabecera={{ titulo: 'Novedades' }} sinNovedades>
      {NOVEDADES.map((n) => (
        <section key={n.fecha} className="novedad">
          <h2>{formatearFecha(n.fecha)}</h2>
          <PuntosNovedad novedad={n} />
        </section>
      ))}
      <p className="novedad-reportar">
        ¿Una idea, un fallo, algo que no te convence? Cuéntanoslo. <Opinar />
      </p>
    </Pagina>
  );
}
