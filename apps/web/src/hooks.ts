import { useEffect, useRef, useState } from 'react';
import {
  queryOptions,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { EVENTO_PENDIENTES, leerPendientes, type EnlacePendiente } from './enlacesPendientes.js';
import { api } from './api.js';
import { esperaDeRenovar } from './portada.js';
import { esperaDeTorneo, proximoCambio } from './torneo.js';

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

/**
 * `staleTime`: con `Infinity` valen los datos que ya haya, salvo que se hayan invalidado
 * (pelear, subir de nivel).
 */
export const useBrute = (slug: string, enabled = true, staleTime = 0) =>
  useQuery({ queryKey: ['brute', slug], queryFn: () => api.brute(slug), enabled, staleTime });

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

/** Tambien la lleva el sorteo de «Pelea al azar», que es el principio de una pelea. */
export const PELEAR = ['pelear'];
/** Hay una pelea arrancando, desde el boton que sea: mientras, ni otra ni cambiar de peleon. */
export const usePeleando = (): boolean => useIsMutating({ mutationKey: PELEAR }) > 0;

export const consultaRecomendadas = (slug: string, excluir: string[]) =>
  queryOptions({
    queryKey: ['recomendadas', slug, excluir],
    queryFn: () => api.recomendadas(slug, excluir),
  });

/** Pelear contra alguien e ir a ver el combate: la arena, la revancha y las recomendadas. */
export function usePelear(slug: string) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: PELEAR,
    mutationFn: (rival: string) => api.startFight(slug, rival),
    // Lo que se veia ya no vale (el rival cambio de nivel, no quedan peleas): se pide otra vez.
    onError: () => {
      for (const clave of ['recomendadas', 'me'])
        void queryClient.invalidateQueries({ queryKey: [clave] });
    },
    onSuccess: async (result) => {
      // El resultado viaja con la navegacion: la repeticion no trae la experiencia. Se navega
      // antes de refrescar: en el final del combate, los datos nuevos cambiaban el modal.
      await navigate(`/fight/${result.fightId}`, {
        state: {
          resultado: {
            slug,
            won: result.won,
            xpGained: result.xpGained,
            xpExtra: result.xpExtra,
            leveledUp: result.leveledUp,
          },
        },
      });
      // Fuera, no caducadas: al volver no se puede ver ni un instante la gratis ya gastada.
      queryClient.removeQueries({ queryKey: ['recomendadas'] });
      // Mientras se ve el combate, para que el modal del final no crezca al llegar.
      if (!result.leveledUp) void queryClient.prefetchQuery(consultaRecomendadas(slug, []));
      await Promise.all(
        [['brute', slug], ['fights', slug], ['avisos'], ['me'], ['hoy'], ['rankings']].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}

/** El torneo, que se vuelve a pedir solo al jugarse una ronda y al cerrar el dia. */
export function useTorneo() {
  const torneo = useQuery({ queryKey: ['torneo'], queryFn: api.torneo });
  const { data, refetch } = torneo;
  // Lo ultimo recibido, sin que reprograme: solo lo hace que cambie el instante que se espera.
  const ultimo = useRef(data);
  ultimo.current = data;
  const cambio = data === undefined ? undefined : proximoCambio(data);
  useEffect(() => {
    if (cambio === undefined) return;
    let id: ReturnType<typeof setTimeout>;
    const programar = (intento: number) => {
      if (ultimo.current === undefined) return;
      id = setTimeout(
        () => {
          void refetch();
          // Si el servidor ya cambio, `cambio` es otro y este reloj se para.
          programar(intento + 1);
        },
        esperaDeTorneo(ultimo.current, Date.now(), intento),
      );
    };
    programar(0);
    return () => clearTimeout(id);
  }, [cambio, refetch]);
  return torneo;
}

/** Al cierre cambia el dia: se insiste hasta tener la tabla nueva, y con ella todo lo demas. */
export function useRenovarAlCierre(cierraA: string | undefined) {
  const queryClient = useQueryClient();
  const anterior = useRef(cierraA);
  useEffect(() => {
    if (cierraA === undefined) return;
    if (anterior.current !== undefined && anterior.current !== cierraA) {
      // Las peleas que quedan, las recomendadas y los ataques tambien eran de ayer.
      for (const clave of ['me', 'recomendadas', 'avisos'])
        void queryClient.invalidateQueries({ queryKey: [clave] });
    }
    anterior.current = cierraA;
    let id: ReturnType<typeof setTimeout>;
    const programar = (intento: number) => {
      const espera = esperaDeRenovar(new Date(cierraA).getTime(), Date.now(), intento);
      // setTimeout no acepta mas de ~24 dias; el cierre esta a menos de uno.
      if (espera > 2 * 24 * 60 * 60 * 1000) return;
      id = setTimeout(() => {
        for (const clave of ['rankings', 'hoy'])
          void queryClient.invalidateQueries({ queryKey: [clave] });
        programar(intento + 1);
      }, espera);
    };
    programar(0);
    return () => clearTimeout(id);
  }, [cierraA, queryClient]);
}
