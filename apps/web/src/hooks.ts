import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { EVENTO_PENDIENTES, leerPendientes, type EnlacePendiente } from './enlacesPendientes.js';
import { api } from './api.js';

/**
 * Fresco 5 s: el que llega dentro del HTML (main.tsx) no se vuelve a pedir al montar
 * la pagina. Lo que cambia /me (crear, entrar, salir) lo invalida igual.
 */
export const useMe = () => useQuery({ queryKey: ['me'], queryFn: api.me, staleTime: 5_000 });

/**
 * Un luchador es mio si esta en /me. Es la unica forma de saberlo en el cliente.
 *
 * Devuelve tambien `sabido`: mientras /me carga NO se sabe de quien es, y dar
 * por hecho que no es tuyo hace que tu propia ficha ensene un instante el boton
 * de desafiarte a ti mismo.
 */
export function useIsMine(slug: string): { mio: boolean; sabido: boolean } {
  const me = useMe();
  return {
    mio: me.data?.brutes.some((b) => b.slug === slug) ?? false,
    sabido: me.data !== undefined,
  };
}

/** La cuenta de este navegador. Mientras /me carga, `sabido` es falso y `cuenta` null. */
export function useCuenta(): {
  cuenta: { email: string; cambiarSinClave: boolean } | null;
  sabido: boolean;
} {
  const me = useMe();
  return { cuenta: me.data?.account ?? null, sabido: me.data !== undefined };
}

export const useBrute = (slug: string, enabled = true) =>
  useQuery({ queryKey: ['brute', slug], queryFn: () => api.brute(slug), enabled });

/**
 * Los enlaces de recuperacion sin guardar, al dia: los cambia una tarjeta y lo
 * notan la ficha, la portada y cualquier otra pestana.
 */
export function usePendientes(): EnlacePendiente[] {
  const [lista, setLista] = useState(() => leerPendientes());
  useEffect(() => {
    const leer = (): void => setLista(leerPendientes());
    window.addEventListener(EVENTO_PENDIENTES, leer);
    window.addEventListener('storage', leer);
    return () => {
      window.removeEventListener(EVENTO_PENDIENTES, leer);
      window.removeEventListener('storage', leer);
    };
  }, []);
  return lista;
}
