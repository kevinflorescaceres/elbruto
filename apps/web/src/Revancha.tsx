import { puedeAtacar } from '@camorra/engine';
import type { BruteProfile } from '@camorra/shared';
import { ApiError } from './api.js';
import { candadoActivo } from './enlacesPendientes.js';
import { useMe, usePelear, usePendientes } from './hooks.js';
import { Boton } from './ui.js';

/**
 * «Revancha»: otra pelea contra el mismo, sin pasar por la arena. Es una pelea como
 * cualquiera (gasta una del dia). No sale si no se puede dar: sin peleas, con una mejora
 * pendiente, con el enlace sin guardar, contra un peleon propio o fuera de nivel. Tampoco si
 * `mio` no esta entre los peleones de quien mira: el resultado de la pelea se queda en el
 * historial del navegador y sobrevive a cerrar sesion. El nivel del rival es el de aquella
 * pelea: si desde entonces se ha ido, el servidor lo dice.
 */
export function Revancha({
  mio,
  rival,
}: {
  mio: BruteProfile;
  rival: { slug: string; level: number };
}) {
  const me = useMe();
  const pendientes = usePendientes();
  const pelear = usePelear(mio.slug);
  const esMio = (slug: string) => me.data?.brutes.some((b) => b.slug === slug) === true;
  if (
    !esMio(mio.slug) ||
    esMio(rival.slug) ||
    mio.fightsLeftToday <= 0 ||
    mio.pendingLevelUp ||
    !puedeAtacar(mio.level, rival.level) ||
    candadoActivo(mio.slug, pendientes, me.data?.account)
  )
    return null;
  return (
    <>
      <Boton disabled={pelear.isPending} onClick={() => pelear.mutate(rival.slug)}>
        {pelear.isPending ? 'Peleando…' : 'Revancha'}
      </Boton>
      {pelear.error && (
        <p className="error fin-revancha-error" role="alert">
          {pelear.error instanceof ApiError ? pelear.error.message : 'No se ha podido pelear'}
        </p>
      )}
    </>
  );
}
