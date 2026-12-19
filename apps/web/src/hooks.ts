import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { EVENTO_PENDIENTES, leerPendientes, type EnlacePendiente } from './enlacesPendientes.js';
import { api } from './api.js';

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: api.me });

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

/** Pelear contra alguien e ir a ver el combate: la arena y la revancha. */
export function usePelear(slug: string) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (rival: string) => api.startFight(slug, rival),
    onSuccess: async (result) => {
      // El resultado viaja con la navegacion: la repeticion no trae la experiencia. Se navega
      // antes de refrescar: en el final del combate, los datos nuevos cambiaban el modal.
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
      await Promise.all(
        [['brute', slug], ['fights', slug], ['me'], ['hoy']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}

/** Deshabilitar un peleon propio. */
export function useDisableBrute(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason?: string) => api.disableBrute(slug, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['brute', slug] });
    },
  });
}

/** Habilitar un peleon propio deshabilitado. */
export function useEnableBrute(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.enableBrute(slug),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['brute', slug] });
    },
  });
}
