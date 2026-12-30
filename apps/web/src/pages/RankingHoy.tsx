/**
 * Los rankings de hoy: quien ha ganado mas, contando todas sus peleas del dia, y a quien atacan
 * mas. No dan premios ni tienen reglas: eso es la competencia (`Competencia.tsx`).
 */
import { useQuery } from '@tanstack/react-query';
import { api } from '../api.js';
import { Deslizable } from '../Deslizable.js';
import { useRenovarAlCierre } from '../hooks.js';
import { INICIO } from '../inicio.js';
import { SeccionesRanking } from '../SeccionesRanking.js';
import { TablaRanking } from '../TablaRanking.js';
import { Pagina } from '../ui.js';

export function RankingHoyPage() {
  return (
    <Pagina
      volver={INICIO}
      cabecera={{
        titulo: 'Ranking de hoy',
        bajada: 'Empieza de cero cada medianoche.',
        secciones: <SeccionesRanking />,
      }}
    >
      <Deslizable
        etiqueta="Qué ranking de hoy ver"
        vistas={[
          { id: 'ganadas', nombre: 'Más ganadas', panel: (a) => <Ganadas activa={a} /> },
          { id: 'buscados', nombre: 'Los más buscados', panel: (a) => <Buscados activa={a} /> },
        ]}
      />
    </Pagina>
  );
}

function Ganadas({ activa }: { activa: boolean }) {
  const consulta = useQuery({ queryKey: ['ranking-hoy'], queryFn: api.rankingHoy });
  useRenovarAlCierre(consulta.data?.cierraA);
  return (
    <TablaRanking
      consulta={consulta}
      activa={activa}
      explica="Los que más han ganado hoy, atacando o defendiéndose."
      dato="hoy"
      vacio="Hoy todavía no gana nadie."
      cuantos={(total, vistos) => `Hoy han ganado ${total} peleones; aquí, los ${vistos} primeros.`}
    />
  );
}

function Buscados({ activa }: { activa: boolean }) {
  const consulta = useQuery({ queryKey: ['ranking-hoy', 'buscados'], queryFn: api.buscados });
  useRenovarAlCierre(consulta.data?.cierraA);
  return (
    <TablaRanking
      consulta={consulta}
      activa={activa}
      explica="A los que más rivales distintos han atacado hoy."
      dato="buscado"
      vacio="Hoy todavía no atacan a nadie."
      cuantos={(total, vistos) =>
        `Hoy han atacado a ${total} peleones; aquí, los ${vistos} primeros.`
      }
    />
  );
}
