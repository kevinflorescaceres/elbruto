import { useEffect } from 'react';
import { Pagina, useVolverAPortada } from '../ui.js';
import { Opinar } from '../Opinar.js';
import { ETIQUETA, NOVEDADES, formatearFecha, marcarVista } from '../novedades.js';

/** Lo que cambio, de lo mas nuevo a lo mas viejo. Verla apaga el punto de la barra. */
export function NovedadesPage() {
  const volver = useVolverAPortada();
  useEffect(() => {
    marcarVista();
  }, []);

  return (
    <Pagina volver={volver} cabecera={{ titulo: 'Novedades' }}>
      {NOVEDADES.map((n) => (
        <section key={n.fecha} className="novedad">
          <h2>{formatearFecha(n.fecha)}</h2>
          <ul className="novedad-puntos">
            {n.puntos.map((p, i) => (
              <li key={i}>
                <span className={`novedad-tipo novedad-${p.tipo}`}>{ETIQUETA[p.tipo]}</span>
                <span>{p.texto}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="novedad-reportar">
        ¿Una idea, un fallo, algo que no te convence? Cuéntanoslo. <Opinar />
      </p>
    </Pagina>
  );
}
