import { useMutation } from '@tanstack/react-query';
import { api, ApiError } from './api.js';
import { candadoActivo } from './enlacesPendientes.js';
import { PELEAR, useMe, usePeleando, usePelear, usePendientes } from './hooks.js';
import { Boton } from './ui.js';

/**
 * «Pelea al azar»: sin pasar por la arena, contra uno de la tanda que la arena ofreceria
 * (gente de tu nivel, con bots de relleno). Elegir a quien no es una regla de juego: el
 * servidor ya da la tanda al azar y valida la pelea. No sale donde «Buscar pelea» no
 * deja pelear: sin peleas o con el enlace sin guardar.
 */
export function PeleaAlAzar({ slug, quedan }: { slug: string; quedan: number }) {
  const me = useMe();
  const pendientes = usePendientes();
  const pelear = usePelear(slug);
  const peleando = usePeleando();
  const rival = useMutation({
    mutationKey: PELEAR,
    mutationFn: async () => {
      const { opponents } = await api.opponents(slug);
      const elegido = opponents[Math.floor(Math.random() * opponents.length)];
      if (elegido === undefined) throw new Error('Ahora mismo no hay nadie con quien pelear.');
      return elegido.slug;
    },
    onSuccess: (elegido) => pelear.mutate(elegido),
  });
  if (quedan <= 0 || candadoActivo(slug, pendientes, me.data?.account)) return null;
  const ocupado = rival.isPending || pelear.isPending;
  const error = rival.error ?? pelear.error;
  return (
    <>
      <Boton disabled={ocupado || peleando} onClick={() => rival.mutate()}>
        {ocupado ? 'Peleando…' : 'Pelea al azar'}
      </Boton>
      {error !== null && (
        <p className="error peleon-error" role="alert">
          {error instanceof ApiError || rival.error !== null
            ? error.message
            : 'No se ha podido pelear'}
        </p>
      )}
    </>
  );
}
