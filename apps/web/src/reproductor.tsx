/**
 * El reproductor del combate, bajado aparte: Pixi y GSAP son la mitad del peso del bundle y solo
 * los usan el 1v1 y el 2v2. Si no se puede bajar, el combate se queda en texto (`SinEscena`), que
 * no los necesita; antes el fallo se llevaba la pagina entera.
 */
import { lazy } from 'react';
import { SinEscena } from './SinEscena.js';
import { bajarPagina } from './trozos.js';

const bajar = () => import('./FightPlayer.js');

/**
 * Se pide a la vez que el combate, no despues: `lazy` no lo pediria hasta pintarlo, y eso es
 * cuando ya han llegado los datos. En un movil son dos viajes seguidos en vez de dos a la vez.
 * Si falla, ya lo intentara `FightPlayer`.
 */
export const adelantarReproductor = (): void => void bajar().catch(() => undefined);

/** `lazy` se queda con lo primero que recibe: tras un fallo, solo recargar lo vuelve a pedir. */
export const FightPlayer = lazy(async () => {
  try {
    return { default: (await bajarPagina(bajar)).FightPlayer };
  } catch (error) {
    console.error(error);
    return { default: SinBajar };
  }
});

type Props = Omit<Parameters<typeof SinEscena>[0], 'motivo'>;

const SinBajar = (props: Props) => <SinEscena {...props} motivo="sin-bajar" />;
