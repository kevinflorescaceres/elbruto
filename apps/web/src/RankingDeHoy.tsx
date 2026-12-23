/** /ranking con la tabla de hoy de un tramo. La de siempre va en pages/Ranking.tsx. */
import { useQuery } from '@tanstack/react-query';
import { api } from './api.js';
import { ListaVacia } from './Esqueleto.js';
import { useRenovarAlCierre } from './hooks.js';
import { TablaTramo } from './TablaTramo.js';
import { tramoInicial, type VistaTramo } from './portada.js';
import { Boton } from './ui.js';
import { ultimoVisto } from './ultimoVisto.js';

const FILAS = 10;

/** `ver`: el tramo pedido en la direccion; sin el, el de mi ultimo peleon visto. */
export function RankingDeHoy({ ver }: { ver: VistaTramo | null }) {
  const { data, isError, refetch } = useQuery({ queryKey: ['rankings'], queryFn: api.rankings });
  useRenovarAlCierre(data?.cierraA);
  if (data === undefined)
    return isError ? (
      <div className="fila">
        <p>No se han podido cargar las tablas de hoy.</p>
        <Boton onClick={() => void refetch()}>Reintentar</Boton>
      </div>
    ) : (
      <div className="esqueleto">
        <p className="solo-lector" role="status">
          Cargando…
        </p>
        <ListaVacia filas={FILAS} />
      </div>
    );
  const id = ver ?? tramoInicial(data, ultimoVisto());
  const tramo = data.tramos.find((t) => t.id === id);
  if (tramo === undefined) return null;
  return <TablaTramo tramo={tramo} mios={data.mios} filas={FILAS} cierraA={data.cierraA} />;
}
