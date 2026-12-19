import { lazy, useState, type ComponentType } from 'react';
import { bajarPagina } from './trozos.js';

export type PaginaAparte = ComponentType & {
  /** Baja el trozo antes de pintar la pagina, y recarga si ya no existe. */
  preparar: () => Promise<void>;
  /** Lo mismo sin prisa: si falla, ya se intentara al ir a ella. */
  adelantar: () => Promise<void>;
};

/**
 * Una pagina en su trozo. Como `lazy`, pero si el trozo ya esta se pinta directamente:
 * `lazy` pasa siempre por la pantalla de espera, y React no lo quita hasta 300 ms despues de
 * ensenarlo. Entrando directo a una ficha, ese rato se sumaba a la espera de los datos.
 */
export function paginaAparte<M>(
  bajar: () => Promise<M>,
  elegir: (modulo: M) => ComponentType,
): PaginaAparte {
  let lista: ComponentType | null = null;
  const guardar = (modulo: M): ComponentType => (lista = elegir(modulo));
  const Perezosa = lazy(async () => ({ default: guardar(await bajarPagina(bajar)) }));

  function Pagina() {
    // Se decide al montar: cambiar de una a otra despues perderia el estado de la pagina.
    const [Lista] = useState(() => lista);
    return Lista === null ? <Perezosa /> : <Lista />;
  }
  return Object.assign(Pagina, {
    preparar: async () => void guardar(await bajarPagina(bajar)),
    adelantar: async () => void guardar(await bajar()),
  });
}
