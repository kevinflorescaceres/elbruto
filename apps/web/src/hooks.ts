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

/**
 * Lo que llega dentro del HTML (main.tsx) vale 5 s: no se vuelve a pedir al montar la pagina.
 * Lo que lo cambia (crear, entrar, pelear, subir de nivel) lo invalida igual.
 */
export const FRESCO_DEL_HTML = 5_000;

export const useMe = () =>
  useQuery({ queryKey: ['me'], queryFn: api.me, staleTime: FRESCO_DEL_HTML });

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

/** Los logros de quien juega: su pagina y el punto del enlace. */
export const useLogros = (enabled = true) =>
  useQuery({ queryKey: ['logros'], queryFn: api.logros, enabled });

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
    onSuccess: async (result, rival) => {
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
            logros: result.logros,
            precio: result.precio,
            puntos: result.puntos,
          },
        },
      });
      // Fuera, no caducadas: al volver no se puede ver ni un instante la gratis ya gastada.
      queryClient.removeQueries({ queryKey: ['recomendadas'] });
      // Mientras se ve el combate, para que el modal del final no crezca al llegar.
      // Si perdio, ese rival ya sale con «Revancha» (FinCombate.tsx).
      if (!result.leveledUp)
        void queryClient.prefetchQuery(consultaRecomendadas(slug, result.won ? [] : [rival]));
      await Promise.all(
        [
          ['brute', slug],
          ['fights', slug],
          ['brute', rival],
          ['fights', rival],
          ['avisos'],
          ['logros'],
          ['me'],
          ['hoy'],
          ['rankings'],
          ['ranking-hoy'],
          ['ranking'],
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
    },
  });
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
        for (const clave of ['rankings', 'ranking-hoy', 'hoy'])
          void queryClient.invalidateQueries({ queryKey: [clave] });
        programar(intento + 1);
      }, espera);
    };
    programar(0);
    return () => clearTimeout(id);
  }, [cierraA, queryClient]);
}
