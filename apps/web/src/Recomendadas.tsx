/**
 * A quien retar con el peleon elegido: hasta tres rivales, cada uno con su motivo y a
 * un toque de la pelea. Quien sale lo decide el motor.
 */
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { BruteProfile, Recomendada } from '@camorra/shared';
import { api, ApiError } from './api.js';
import { Cara } from './Cara.js';
import { candadoActivo } from './enlacesPendientes.js';
import { useMe, usePeleando, usePelear, usePendientes } from './hooks.js';
import { textoMotivo } from './portada.js';
import { Boton } from './ui.js';

/**
 * `excluir`: los que ya tienen «Revancha» arriba; nulo mientras no se sabe. Con una mejora
 * pendiente o el enlace sin guardar no se puede pelear: no se recomienda a nadie.
 */
export function useRecomendadas(
  brute: BruteProfile | undefined,
  excluir: string[] | null,
): { lista: Recomendada[]; cargando: boolean } {
  const me = useMe();
  const pendientes = usePendientes();
  const slug = brute?.slug ?? '';
  const puede =
    brute !== undefined &&
    !brute.pendingLevelUp &&
    !candadoActivo(slug, pendientes, me.data?.account);
  const { data, isPending } = useQuery({
    queryKey: ['recomendadas', slug, excluir],
    queryFn: () => api.recomendadas(slug, excluir ?? []),
    enabled: puede && excluir !== null,
    // Al cobrarse una revancha cambia `excluir`: las de este mismo peleon siguen a la vista.
    placeholderData: (previas, consulta) => (consulta?.queryKey[1] === slug ? previas : undefined),
  });
  if (!puede) return { lista: [], cargando: false };
  return { lista: data?.recomendadas ?? [], cargando: isPending };
}

/** El hueco de la lista mientras llega, del mismo alto. */
export function EsperaRecomendadas({ filas }: { filas: number }) {
  return (
    <div className="retos" aria-hidden="true">
      <ul>
        {Array.from({ length: filas }, (_, i) => (
          <li key={i} className="reto">
            <span className="cara" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Con `key` por peleon: el error de uno no se queda en el siguiente. */
export function Recomendadas({ brute, lista }: { brute: BruteProfile; lista: Recomendada[] }) {
  const pelear = usePelear(brute.slug);
  const peleando = usePeleando();
  return (
    <div className="retos">
      <ul aria-label={`Peleas recomendadas para ${brute.name}`}>
        {lista.map((r) => {
          const { motivo, rival } = r;
          const este = pelear.isPending && pelear.variables === rival.slug;
          return (
            <li key={rival.slug} className="reto">
              <Link to={`/b/${rival.slug}`} className="reto-rival">
                <Cara appearance={rival.appearance} slug={rival.slug} />
                <span className="reto-texto">
                  <span className={motivo === 'gratis' ? 'reto-motivo gratis' : 'reto-motivo'}>
                    {textoMotivo(r)}
                  </span>
                  <span className="reto-nivel">Nivel {rival.level}</span>
                  <b>{rival.name}</b>
                </span>
              </Link>
              <Boton
                tipo={motivo === 'gratis' ? 'principal' : 'secundario'}
                // El pulsado no se apaga: perderia el foco, y si falla hay que volver a el.
                disabled={peleando && !este}
                nombre={`Retar${motivo === 'gratis' ? ' gratis' : ''} a ${rival.name}`}
                onClick={() => {
                  if (!peleando) pelear.mutate(rival.slug);
                }}
              >
                {este ? 'Peleando…' : 'Retar'}
              </Boton>
            </li>
          );
        })}
      </ul>
      {pelear.isError && (
        <p className="error" role="alert">
          {pelear.error instanceof ApiError ? pelear.error.message : 'No se ha podido pelear'}
        </p>
      )}
    </div>
  );
}
