import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from './api.js';
import { Fighter } from './art/Fighter.js';
import { candadoActivo } from './enlacesPendientes.js';
import { useMe, usePelear, usePendientes } from './hooks.js';
import type { Turno } from './portada.js';
import { Boton } from './ui.js';

/** La misma consulta en la portada y en la tarjeta. */
export function useRivalDelDia(slug: string | undefined) {
  return useQuery({
    queryKey: ['rival', slug],
    queryFn: () => api.rivalDelDia(slug ?? ''),
    enabled: slug !== undefined,
  });
}

/**
 * El rival del dia del peleon del boton: uno de su nivel o uno por delante, el
 * mismo todo el dia. La primera pelea contra el no gasta pelea del dia (se puede
 * aunque no queden) y perderla da 2 de experiencia.
 */
export function RivalDelDia({ turno }: { turno: Turno }) {
  const { brute } = turno;
  const me = useMe();
  const pendientes = usePendientes();
  const pelear = usePelear(brute.slug);
  const { data } = useRivalDelDia(brute.slug);
  if (data === undefined || data.rival === null) return null;

  const { rival, vencido } = data;
  // Con una mejora pendiente no se puede pelear: la cinta no promete nada.
  const gratis = data.gratis && !vencido && turno.tipo !== 'mejora';
  // La gratis entra aunque no queden peleas del dia; con una mejora pendiente, no.
  const puede =
    !vencido &&
    (turno.tipo === 'pelear' || (gratis && turno.tipo === 'esperar')) &&
    !candadoActivo(brute.slug, pendientes, me.data?.account);

  let detalle: ReactNode = null;
  if (vencido) detalle = 'Ya le ganaste hoy. Mañana, otro.';
  else if (turno.tipo === 'mejora') detalle = 'Elige antes la mejora y podrás retarle.';
  else if (gratis) detalle = 'No gasta pelea. Si pierdes, +2 de experiencia en vez de +1.';
  else if (turno.tipo === 'esperar')
    detalle = 'Hoy ya no quedan peleas para retarle; mañana, otro.';

  return (
    <section className="rival-dia" aria-labelledby="rival-dia">
      <h3 id="rival-dia" className={gratis ? 'rival-dia-cinta gratis' : 'rival-dia-cinta'}>
        Rival del día de {brute.name}
        {gratis && ' · Pelea gratis'}
      </h3>
      <div className="rival-dia-cuerpo">
        <div className="rival-dia-busto">
          <Fighter appearance={rival.appearance} slug={rival.slug} encuadre="busto" />
        </div>
        <div className="rival-dia-texto">
          <p>
            <Link to={`/b/${rival.slug}`} className="rival-dia-nombre">
              {rival.name}
            </Link>{' '}
            Nivel {rival.level}
          </p>
          {detalle !== null && <p>{detalle}</p>}
          {pelear.isError && (
            <p className="error" role="alert">
              {pelear.error.message}
            </p>
          )}
        </div>
        {puede && (
          <Boton
            tipo={gratis ? 'principal' : 'secundario'}
            disabled={pelear.isPending}
            onClick={() => pelear.mutate(rival.slug)}
          >
            {pelear.isPending ? 'Peleando…' : gratis ? 'Retar gratis' : 'Retar'}
          </Boton>
        )}
      </div>
    </section>
  );
}
