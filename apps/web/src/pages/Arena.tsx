import { useState } from 'react';
import { esGigante } from '@camorra/engine';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ARENA_RIVALES, EXCLUIR_MAX } from '@camorra/shared';
import { SelloRacha } from '../SelloRacha.js';
import { Link, useNavigate, useParams } from 'react-router';
import { armaVisible, Fighter } from '../art/Fighter.js';
import { Boton, Confirmar, cuenta, Pagina, record, TarjetaBoton, TusCifras } from '../ui.js';
import { useBrute } from '../hooks.js';
import { api, ApiError } from '../api.js';

export function ArenaPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const yo = useBrute(slug);
  // Tocar una tarjeta la elige; pelear es otro gesto (Confirmar).
  const [elegido, setElegido] = useState<string | null>(null);
  // La lista de siempre o solo bots, para entrenar. Pelear con un bot cuenta igual.
  const [soloBots, setSoloBots] = useState(false);
  // Cada pagina es una tanda al azar; "Mostrar mas" pide otra excluyendo a los
  // ya vistos. Una tanda corta quiere decir que no queda nadie mas de tu nivel.
  const opponents = useInfiniteQuery({
    queryKey: ['opponents', slug, soloBots],
    queryFn: ({ pageParam }) => api.opponents(slug, soloBots, pageParam),
    initialPageParam: [] as string[],
    getNextPageParam: (ultima, _paginas, vistos) => {
      if (ultima.opponents.length < ARENA_RIVALES) return undefined;
      const siguientes = [...vistos, ...ultima.opponents.map((r) => r.slug)];
      return siguientes.length > EXCLUIR_MAX ? undefined : siguientes;
    },
    // Cada visita a la arena debe traer una tanda nueva.
    staleTime: 0,
    gcTime: 0,
  });
  const rivales = opponents.data?.pages.flatMap((p) => p.opponents) ?? [];

  const fight = useMutation({
    mutationFn: (opponentSlug: string) => api.startFight(slug, opponentSlug),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['brute', slug] });
      await queryClient.invalidateQueries({ queryKey: ['fights', slug] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      await queryClient.invalidateQueries({ queryKey: ['hoy'] });
      // El resultado viaja con la navegacion: la repeticion no trae la experiencia.
      await navigate(`/fight/${result.fightId}`, {
        state: {
          resultado: {
            slug,
            won: result.won,
            xpGained: result.xpGained,
            leveledUp: result.leveledUp,
          },
        },
      });
    },
  });

  // Solo un 403 quiere decir que no es tuyo; un 404, un limite o la red caida son otra cosa.
  if (opponents.error) {
    const estado = opponents.error instanceof ApiError ? opponents.error.status : 0;
    const [titulo, texto] =
      estado === 403
        ? ['Aquí no pintas nada', 'Solo el dueño de un peleón puede buscarle pelea.']
        : estado === 404
          ? [
              'Ese peleón no existe',
              'Puede que el enlace esté mal copiado o que lo hayan retirado.',
            ]
          : estado === 429
            ? [
                'Demasiadas vueltas',
                'Has buscado rivales muchas veces seguidas. Espera un momento y vuelve a entrar.',
              ]
            : ['No se han podido traer los rivales', 'Revisa la conexión y vuelve a probar.'];
    return (
      <Pagina>
        <h1>{titulo}</h1>
        <p className="apagado">{texto}</p>
        <Link to={`/b/${slug}`}>Volver a la ficha</Link>
      </Pagina>
    );
  }

  return (
    <Pagina
      volver={{ a: `/b/${slug}`, texto: 'Volver a la ficha' }}
      cabecera={{
        titulo: 'Elige rival',
        bajada: soloBots
          ? 'Bots de tu nivel y, si hay, uno gigante, para entrenar. Cuenta como cualquier pelea.'
          : 'Gente de tu nivel y, si hay, un gigante. Elige y ya no hay vuelta atrás.',
      }}
    >
      <div className="pestanas" role="group" aria-label="Contra quién pelear">
        {[
          { bots: false, texto: 'Rivales' },
          { bots: true, texto: 'Bots' },
        ].map((p) => (
          <button
            key={p.texto}
            type="button"
            className="boton"
            aria-pressed={soloBots === p.bots}
            onClick={() => {
              setSoloBots(p.bots);
              setElegido(null);
            }}
          >
            {p.texto}
          </button>
        ))}
      </div>
      {opponents.isPending && <p className="apagado">Buscando…</p>}
      {opponents.data !== undefined && rivales.length === 0 && (
        <p className="apagado">Nadie de tu nivel por aquí.</p>
      )}
      {yo.data !== undefined && <TusCifras brute={yo.data} />}
      <div className="rejilla">
        {rivales.map((rival) => (
          <TarjetaBoton
            key={rival.slug}
            disabled={fight.isPending}
            seleccionada={elegido === rival.slug}
            onClick={() => setElegido(rival.slug)}
          >
            <div className="ficha-mini">
              <Fighter
                appearance={rival.appearance}
                slug={rival.slug}
                weapon={armaVisible(rival.weapons)}
                height={92}
              />
              <div className="rival-datos">
                <strong className="rival-nombre">{rival.name}</strong>
                <SelloRacha racha={rival.racha} />
                {yo.data !== undefined && esGigante(yo.data.level, rival.level) && (
                  <span className="marca-gigante">
                    Gigante · +{rival.level - yo.data.level} niveles
                  </span>
                )}
                <span className="apagado">
                  Nivel {rival.level} · {rival.maxHp} de vida
                </span>
                <span className="apagado">{record(rival.wins, rival.losses)}</span>
                <span className="apagado">
                  {cuenta(rival.weapons.length, 'arma', 'armas')} ·{' '}
                  {cuenta(rival.skills.length, 'maña', 'mañas')} ·{' '}
                  {cuenta(rival.pets.length, 'bicho', 'bichos')}
                </span>
              </div>
            </div>
          </TarjetaBoton>
        ))}
      </div>
      {opponents.hasNextPage && (
        <div className="mas-rivales">
          <Boton
            disabled={opponents.isFetchingNextPage}
            onClick={() => void opponents.fetchNextPage()}
          >
            {opponents.isFetchingNextPage ? 'Buscando…' : 'Mostrar más'}
          </Boton>
        </div>
      )}
      {!opponents.hasNextPage && (opponents.data?.pages.length ?? 0) > 1 && (
        <p className="apagado mas-rivales">
          {soloBots ? 'No hay más bots de tu nivel.' : 'No hay nadie más de tu nivel.'}
        </p>
      )}
      {/* Junto al boton que lo provoca: arriba quedaba fuera de la vista. */}
      {fight.error && (
        <p className="error" role="alert">
          {fight.error instanceof ApiError ? fight.error.message : 'No se ha podido pelear'}
        </p>
      )}
      {elegido !== null && (
        <Confirmar disabled={fight.isPending} onClick={() => fight.mutate(elegido)}>
          {fight.isPending
            ? 'Peleando…'
            : `Pelear contra ${rivales.find((r) => r.slug === elegido)?.name ?? ''}`}
        </Confirmar>
      )}
    </Pagina>
  );
}
