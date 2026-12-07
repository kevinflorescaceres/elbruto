/**
 * La repeticion de un 2v2. Publica, como la de un 1v1: el enlace se comparte. La
 * tarjeta del final es mas sencilla que la del 1v1: no hay experiencia ni peleas
 * del dia que contar.
 */
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import type { DuoReplay } from '@camorra/shared';
import { api, ApiError } from '../api.js';
import { Boton, Pagina } from '../ui.js';
import { FightLog } from '../FightLog.js';
import { EscenaCombate } from '../EscenaCombate.js';
import { NadieAqui } from '../Escenario.js';
import { CompartirEnlace } from '../CompartirEnlace.js';
import { CrearAqui } from '../CrearPeleon.js';
import { useMe } from '../hooks.js';
import { resumenDelCombate, tieneFrases } from '../fightLines.js';
import { cartelDeGanador, peleonesDe, tituloDe } from '../combate.js';

const cargarPlayer = () => import('../FightPlayer.js');
const FightPlayer = lazy(() => cargarPlayer().then((m) => ({ default: m.FightPlayer })));

export function DuoFightPage() {
  const { id = '' } = useParams();
  const duo = useQuery({ queryKey: ['duo', id], queryFn: () => api.duo(id) });
  useEffect(() => {
    void cargarPlayer();
  }, []);

  if (duo.isPending)
    return (
      <Pagina sinAvisos>
        <p className="apagado">Cargando…</p>
      </Pagina>
    );
  if (duo.error) {
    const noExiste = duo.error instanceof ApiError && duo.error.status === 404;
    const volver = (
      <div className="fila">
        {!noExiste && (
          <Boton tipo="principal" onClick={() => void duo.refetch()}>
            Reintentar
          </Boton>
        )}
        <Link to="/2v2" className={noExiste ? 'boton' : undefined}>
          Ir al 2v2
        </Link>
      </div>
    );
    return (
      <Pagina sinAvisos>
        {noExiste ? (
          <NadieAqui titulo="Ese combate no existe">{volver}</NadieAqui>
        ) : (
          <>
            <h1>No se ha podido cargar el combate</h1>
            {volver}
          </>
        )}
      </Pagina>
    );
  }
  return <VistaDuo replay={duo.data} />;
}

export function VistaDuo({ replay, extra }: { replay: DuoReplay; extra?: ReactNode }) {
  const me = useMe();
  const [terminado, setTerminado] = useState(false);
  const [yaTermino, setYaTermino] = useState(false);
  const finTitulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (terminado) setYaTermino(true);
  }, [terminado]);
  // Como en el 1v1 (Fight.tsx): al acabar se va la barra del reproductor y con
  // ella el foco de "Ir al final", que pasa al resultado; y si la tarjeta queda
  // bajo el pliegue, se trae a la vista. Depende de `yaTermino` porque el titulo
  // aparece en el render siguiente a `terminado`.
  useEffect(() => {
    if (!terminado) return;
    const titulo = finTitulo.current;
    if (titulo === null) return;
    const perdido = document.activeElement === null || document.activeElement === document.body;
    if (perdido) titulo.focus({ preventScroll: true });
    const tarjeta = titulo.closest('section');
    if (tarjeta === null) return;
    const caja = tarjeta.getBoundingClientRect();
    if (caja.top > 0 && caja.bottom > window.innerHeight) {
      const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      tarjeta.scrollIntoView({ block: 'nearest', behavior: quieto ? 'auto' : 'smooth' });
    }
  }, [terminado, yaTermino]);
  const sinPeleon = me.data !== undefined && me.data.brutes.length === 0;

  // De que lado estoy, si alguno de los cuatro es mio.
  const mios = new Set(me.data?.brutes.map((b) => b.slug) ?? []);
  const miLado = peleonesDe(replay).find((p) => mios.has(p.slug))?.side;
  const titulo = tituloDe(replay);
  const texto = <FightLog replay={replay} />;
  const conFrases = tieneFrases(replay.log);
  // Quien mira sin peleon en el combate lee "Ganan X y Y": la frase no repite los nombres.
  const resumen = resumenDelCombate(replay, { sinGanadorDelante: miLado === undefined });

  return (
    <Pagina
      sinAvisos
      volver={{ a: '/2v2', texto: '2v2' }}
      cabecera={{
        titulo,
        compacta: true,
        // Quien llega por un enlace sin peleon no sabe donde esta, como en el 1v1.
        ...(sinPeleon && {
          bajada: 'En Camorra cada peleón sale de un nombre y pelea solo. Esto fue un 2 contra 2.',
        }),
      }}
      pegada
    >
      {extra}
      <Suspense
        fallback={
          <EscenaCombate
            peleones={peleonesDe(replay)}
            pie="Montando la escena…"
            texto={texto}
            conFrases={conFrases}
          />
        }
      >
        <FightPlayer
          replay={replay}
          alTerminar={setTerminado}
          texto={texto}
          conFrases={conFrases}
        />
      </Suspense>

      {yaTermino && (
        <section className="tarjeta fin" aria-labelledby="fin-titulo">
          <div role="status">
            <h2 id="fin-titulo" className="fin-titulo" ref={finTitulo} tabIndex={-1}>
              {miLado === undefined
                ? cartelDeGanador(replay)
                : miLado === replay.winner
                  ? 'Ganasteis'
                  : 'Perdisteis'}
            </h2>
            {/* Lo que decidio el combate, como en el 1v1 (`FinCombate`). */}
            {resumen !== null && <p className="fin-cronica">{resumen.texto}</p>}
          </div>
          {miLado !== undefined && (
            <div className="fila fin-acciones">
              <Link to="/2v2" className="boton principal">
                Otro 2v2
              </Link>
            </div>
          )}
          {/* El enlace compartido es la puerta de entrada: quien no juega, crea aqui el suyo. */}
          {sinPeleon && (
            <div className="fin-ytu">
              <CrearAqui
                titulo="¿Y tú?"
                aviso="Pon un nombre y tendrás un peleón. Lo demás lo deciden él y la mala suerte."
              />
            </div>
          )}
          <div className="fila enlaces-combate">
            <CompartirEnlace
              url={window.location.href}
              titulo={titulo}
              texto={`${titulo}. ¿Quién ganó?`}
              dondeCopiar="de la barra de direcciones"
              textos={{
                compartir: 'Compartir el combate',
                copiar: 'Copiar el enlace del combate',
              }}
              discreto
            />
          </div>
        </section>
      )}
    </Pagina>
  );
}
