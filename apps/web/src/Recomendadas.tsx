/**
 * A quien retar con el peleon elegido: hasta tres rivales, cada uno con su motivo y a
 * un toque de la pelea. Quien sale lo decide el motor.
 */
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { BruteProfile, Recomendada } from '@camorra/shared';
import { Cara } from './Cara.js';
import { candadoActivo } from './enlacesPendientes.js';
import { ErrorDePelea } from './ErrorDePelea.js';
import { consultaRecomendadas, useMe, usePeleando, usePelear, usePendientes } from './hooks.js';
import { textoMotivo, textoPrecioDe } from './portada.js';
import { YA_VENCIDO_CORTO } from './rivalDetalle.js';
import { Boton } from './ui.js';

/**
 * `excluir`: los que ya tienen «Revancha» arriba; nulo mientras no se sabe. Con una mejora
 * pendiente o el enlace sin guardar no se puede pelear: no se recomienda a nadie.
 */
export function useRecomendadas(
  brute: BruteProfile | undefined,
  excluir: string[] | null,
): { lista: Recomendada[]; vencidos: string[]; cargando: boolean } {
  const me = useMe();
  const pendientes = usePendientes();
  const slug = brute?.slug ?? '';
  const puede =
    brute !== undefined &&
    !brute.pendingLevelUp &&
    !candadoActivo(slug, pendientes, me.data?.account);
  const { data, isPending } = useQuery({
    ...consultaRecomendadas(slug, excluir ?? []),
    enabled: puede && excluir !== null,
    // Al cobrarse una revancha cambia `excluir`: las de este mismo peleon siguen a la vista.
    placeholderData: (previas, consulta) => (consulta?.queryKey[1] === slug ? previas : undefined),
  });
  if (!puede) return { lista: [], vencidos: [], cargando: false };
  return { lista: data?.recomendadas ?? [], vencidos: data?.vencidos ?? [], cargando: isPending };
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
export function Recomendadas({
  brute,
  lista,
  vencidos,
  segundas = false,
}: {
  brute: BruteProfile;
  lista: Recomendada[];
  /** Los que ya vencio hoy. */
  vencidos: string[];
  /** Tras «Otros rivales», en el final del combate: lo principal ya esta arriba, y aqui no hay cajas. */
  segundas?: boolean;
}) {
  const pelear = usePelear(brute.slug);
  const peleando = usePeleando();
  return (
    <div className={segundas ? 'retos fin-rivales' : 'retos'}>
      <ul aria-label={`Peleas recomendadas para ${brute.name}`}>
        {lista.map((r) => {
          const { motivo, rival } = r;
          const precio = textoPrecioDe(r);
          const este = pelear.isPending && pelear.variables === rival.slug;
          const gratis = motivo === 'gratis';
          return (
            <li key={rival.slug} className="reto">
              <Link to={`/b/${rival.slug}`} className="reto-rival">
                <Cara appearance={rival.appearance} slug={rival.slug} />
                <span className="reto-texto">
                  <span className={gratis ? 'reto-motivo gratis' : 'reto-motivo'}>
                    {/* Bajo la de este combate, «Revancha» a secas no dice cual es. */}
                    {segundas && motivo === 'revancha' ? 'Te ganó antes' : textoMotivo(r)}
                  </span>
                  <span className="reto-nivel">Nivel {rival.level}</span>
                  <b>{rival.name}</b>
                  {vencidos.includes(rival.slug) && (
                    <span className="ya-vencido">{YA_VENCIDO_CORTO}</span>
                  )}
                  {precio !== null && <span className="reto-precio">{precio}</span>}
                </span>
              </Link>
              <Boton
                tipo={gratis && !segundas ? 'principal' : 'secundario'}
                // El pulsado no se apaga: perderia el foco, y si falla hay que volver a el.
                disabled={peleando && !este}
                nombre={este ? undefined : `Retar${gratis ? ' gratis' : ''} a ${rival.name}`}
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
      <span className="solo-lector" role="status">
        {pelear.isPending && 'Peleando…'}
      </span>
      {pelear.isError && <ErrorDePelea error={pelear.error} />}
    </div>
  );
}
