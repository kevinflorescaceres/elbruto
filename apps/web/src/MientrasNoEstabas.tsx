/**
 * Los ataques recibidos, en la portada de quien ya juega. Hace el papel de
 * `AvisoPeleasModal`, que aqui no se monta: verlos aqui los da por vistos, pero los
 * de hoy siguen ahi hasta pulsar «Ya lo vi».
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, useContext } from 'react';
import { Link } from 'react-router';
import type { AvisoPeleas, BruteProfile } from '@camorra/shared';
import { api, ApiError } from './api.js';
import { darAvisoPorTerminado } from './AvisoPeleasModal.js';
import { Cara } from './Cara.js';
import { candadoActivo } from './enlacesPendientes.js';
import { cuando, RachaCortada } from './historial.js';
import { useMe, usePeleando, usePelear, usePendientes } from './hooks.js';
import { PistaToque } from './PistaToque.js';
import { ATAQUES_VISIBLES, conRevancha, recordarAtaques, type PeleaRecibida } from './recibidas.js';
import { YA_VENCIDO_CORTO } from './rivalDetalle.js';
import { Boton, Tapada } from './ui.js';

function Ataque({ pelea, revancha }: { pelea: PeleaRecibida; revancha: boolean }) {
  const { mio, rival, gane, rachaCortada } = pelea;
  const pelear = usePelear(mio.slug);
  const peleando = usePeleando();
  const me = useMe();
  const pendientes = usePendientes();
  const puede = revancha && !candadoActivo(mio.slug, pendientes, me.data?.account);
  return (
    <li className="ataque">
      <Cara appearance={rival.appearance} slug={rival.slug} />
      <div className="ataque-texto">
        <p>
          <Link to={`/b/${rival.slug}`}>{rival.name}</Link> atacó a <strong>{mio.name}</strong>
        </p>
        <p className="ataque-detalle">
          <span className={gane ? 'resultado gana' : 'resultado pierde'}>
            {gane ? 'Ganaste' : 'Perdiste'}
          </span>
          {rachaCortada !== null && (
            <PistaToque
              texto={`${mio.name} llevaba ${rachaCortada} victorias seguidas. Se cortó en esta pelea.`}
            >
              <RachaCortada racha={rachaCortada} />
            </PistaToque>
          )}
          <time dateTime={pelea.createdAt}>{cuando(pelea.createdAt)}</time>
          <Link to={`/fight/${pelea.id}`}>Ver pelea</Link>
          {puede && pelea.vencidoHoy && <span className="ya-vencido">{YA_VENCIDO_CORTO}</span>}
        </p>
        {pelear.isError && (
          <p className="error" role="alert">
            {pelear.error instanceof ApiError ? pelear.error.message : 'No se ha podido pelear'}
          </p>
        )}
      </div>
      {puede && (
        <Boton
          disabled={peleando}
          nombre={`Revancha de ${mio.name} contra ${rival.name}`}
          onClick={() => pelear.mutate(rival.slug)}
        >
          {pelear.isPending ? 'Peleando…' : 'Revancha'}
        </Boton>
      )}
    </li>
  );
}

/** Quita la seccion hasta que haya ataques posteriores a los que se estaban viendo. */
function useDescartar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.descartarPeleas,
    onSuccess: async () => {
      const queryKey = ['avisos', 'portada'];
      // Una respuesta pedida antes del descarte los traeria de vuelta.
      await queryClient.cancelQueries({ queryKey });
      const vacio: AvisoPeleas = { peleas: [], total: 0, hasta: null };
      queryClient.setQueryData(queryKey, vacio);
      // El boton pulsado desaparece: sin esto el foco se perderia en el body.
      document.getElementById('hoy-pelear')?.focus({ preventScroll: true });
      // Los que hayan entrado con la pagina abierta salen ahora.
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function MientrasNoEstabas({
  aviso,
  brutes,
}: {
  aviso: AvisoPeleas;
  brutes: BruteProfile[];
}) {
  const { hasta, peleas } = aviso;
  const [todos, setTodos] = useState(false);
  const descartar = useDescartar();
  const lista = useRef<HTMLUListElement>(null);
  // «Ver más» desaparece al pulsarlo: el foco pasa al primero de los que salen.
  useEffect(() => {
    if (todos) lista.current?.children[ATAQUES_VISIBLES]?.querySelector('a')?.focus();
  }, [todos]);
  // Con algo encima (/opciones entrando directo) aun no se han visto.
  const tapada = useContext(Tapada) !== null;
  useEffect(() => {
    if (hasta === null || tapada) return;
    darAvisoPorTerminado();
    api.marcarPeleasVistas(hasta).catch(() => {});
  }, [hasta, tapada]);
  useEffect(() => recordarAtaques(peleas), [peleas]);
  if (peleas.length === 0) return null;

  const revanchas = conRevancha(peleas, brutes);
  const resto = todos ? 0 : peleas.length - ATAQUES_VISIBLES;
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-ataques">
      <div className="hoy-cabecera">
        <h2 id="hoy-ataques">Mientras no estabas</h2>
        {hasta !== null && (
          <button
            type="button"
            className="boton-texto"
            // Sin apagarlo mientras envia: perderia el foco, y si falla hay que volver a pulsarlo.
            onClick={() => {
              if (descartar.isPending) return;
              descartar.mutate(hasta, { onSuccess: () => setTodos(false) });
            }}
          >
            Ya lo vi
          </button>
        )}
      </div>
      {descartar.isError && (
        <p className="error" role="alert">
          No se ha podido quitar. Prueba otra vez.
        </p>
      )}
      <ul className="ataques" ref={lista}>
        {(todos ? peleas : peleas.slice(0, ATAQUES_VISIBLES)).map((p) => (
          <Ataque key={p.id} pelea={p} revancha={revanchas.has(p.id)} />
        ))}
      </ul>
      {resto > 0 && (
        <button type="button" className="boton-texto" onClick={() => setTodos(true)}>
          Ver {resto} más
        </button>
      )}
    </section>
  );
}
