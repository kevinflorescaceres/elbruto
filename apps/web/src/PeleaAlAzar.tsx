import { useMutation } from '@tanstack/react-query';
import { api, ApiError } from './api.js';
import { candadoActivo } from './enlacesPendientes.js';
import { PELEAR, useMe, usePeleando, usePelear, usePendientes } from './hooks.js';
import { paraElAzar } from './rivalDetalle.js';
import { Boton } from './ui.js';

/** Un dado, con «Al azar» escrito debajo: en el movil no hay raton que ensene el nombre. */
function Dado() {
  return (
    <svg className="dado" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3.5" />
      <circle cx="8" cy="8" r="1.7" />
      <circle cx="16" cy="8" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="8" cy="16" r="1.7" />
      <circle cx="16" cy="16" r="1.7" />
    </svg>
  );
}

/**
 * «Pelea al azar», un dado al lado de «Buscar pelea»: sin pasar por la arena, contra uno de la tanda que la arena ofreceria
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
      const lista = paraElAzar(opponents);
      const elegido = lista[Math.floor(Math.random() * lista.length)];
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
      <Boton
        nombre={ocupado ? 'Peleando…' : 'Pelea al azar'}
        title="Pelea al azar"
        disabled={ocupado || peleando}
        onClick={() => rival.mutate()}
      >
        <Dado />
        <span className="dado-texto">Al azar</span>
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
