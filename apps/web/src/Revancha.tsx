import { puedeAtacar } from '@camorra/engine';
import type { BruteProfile } from '@camorra/shared';
import { candadoActivo } from './enlacesPendientes.js';
import { ErrorDePelea } from './ErrorDePelea.js';
import { useMe, usePeleando, usePelear, usePendientes } from './hooks.js';
import { Boton } from './ui.js';

interface Rival {
  slug: string;
  name: string;
  level: number;
}

/**
 * Si cabe otra pelea contra el mismo. No cabe sin peleas, con una mejora pendiente, con el enlace
 * sin guardar, contra un peleon propio o fuera de nivel. Tampoco si `mio` no esta entre los
 * peleones de quien mira: el resultado de la pelea se queda en el historial del navegador y
 * sobrevive a cerrar sesion. El nivel del rival es el de aquella pelea: si desde entonces se ha
 * ido, el servidor lo dice.
 */
export function useCabeRevancha(mio: BruteProfile | undefined, rival: Rival): boolean {
  const me = useMe();
  const pendientes = usePendientes();
  const esMio = (slug: string) => me.data?.brutes.some((b) => b.slug === slug) === true;
  return (
    mio !== undefined &&
    esMio(mio.slug) &&
    !esMio(rival.slug) &&
    mio.fightsLeftToday > 0 &&
    !mio.pendingLevelUp &&
    puedeAtacar(mio.level, rival.level) &&
    !candadoActivo(mio.slug, pendientes, me.data?.account)
  );
}

/**
 * «Revancha» en el pie del final. Es una pelea como cualquiera (gasta una del dia, salvo que le haya
 * tocado ser la gratis). `recien`: te acaba de ganar, y es lo que toca. Si no, es una pelea propia de
 * otro rato, y si la ganaste sale apagado: la revancha la pide quien pierde.
 */
export function Revancha({
  mio,
  rival,
  gano,
  recien = false,
  gratis = false,
}: {
  mio: BruteProfile;
  rival: Rival;
  gano: boolean;
  recien?: boolean;
  gratis?: boolean;
}) {
  const pelear = usePelear(mio.slug);
  const peleando = usePeleando();
  return (
    <>
      <Boton
        tipo={recien ? 'principal' : 'secundario'}
        nombre={
          pelear.isPending ? undefined : `Revancha${gratis ? ' gratis' : ''} contra ${rival.name}`
        }
        // El pulsado no se apaga: perderia el foco, y si falla hay que volver a el.
        disabled={gano || (peleando && !pelear.isPending)}
        title={gano ? 'Ya le diste lo suyo. Deja que se lama las heridas.' : undefined}
        onClick={() => {
          if (!peleando) pelear.mutate(rival.slug);
        }}
      >
        {pelear.isPending ? 'Peleando…' : gratis ? 'Revancha gratis' : 'Revancha'}
      </Boton>
      <span className="solo-lector" role="status">
        {pelear.isPending && 'Peleando…'}
      </span>
      {pelear.error && <ErrorDePelea error={pelear.error} />}
    </>
  );
}
