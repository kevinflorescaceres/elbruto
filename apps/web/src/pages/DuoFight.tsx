/**
 * La repeticion de un 2v2. Publica, como la de un 1v1: el enlace se comparte. El
 * modal del final es mas sencillo que el del 1v1: no hay experiencia ni peleas
 * del dia que contar.
 */
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import type { DuoReplay } from '@camorra/shared';
import { Esqueleto, Hueco } from '../Esqueleto.js';
import { api, ApiError } from '../api.js';
import { Boton, Pagina } from '../ui.js';
import { FightLog } from '../FightLog.js';
import { EscenaCombate } from '../EscenaCombate.js';
import { adelantarReproductor, FightPlayer } from '../reproductor.js';
import { NadieAqui } from '../Escenario.js';
import { CrearAqui } from '../CrearPeleon.js';
import { useMe } from '../hooks.js';
import { Modal } from '../Modal.js';
import { claseFin, EnlacesFin, MedallaFin, useFinCombate } from '../FinCombate.js';
import { resumenDelCombate } from '../fightLines.js';
import { cartelDeGanador, peleonesDe, tituloDe } from '../combate.js';

export function DuoFightPage() {
  const { id = '' } = useParams();
  const duo = useQuery({
    queryKey: ['duo', id],
    queryFn: () => api.duo(id),
    // Una pelea guardada no cambia: la que ya esta (tambien la del HTML) no se vuelve a pedir.
    staleTime: Infinity,
  });
  useEffect(adelantarReproductor, []);

  if (duo.isPending)
    return (
      <Pagina
        sinAvisos
        sinOpinar
        pegada
        esperando
        volver={{ a: '/2v2', texto: '2 contra 2' }}
        cabecera={{
          titulo: (
            <>
              <span className="solo-lector">Combate</span>
              <Hueco ancho="min(16rem, 80%)" />
            </>
          ),
          compacta: true,
        }}
      >
        <Esqueleto forma="combate" />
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
  const sinPeleon = me.data !== undefined && me.data.brutes.length === 0;

  // De que lado estoy, si alguno de los cuatro es mio.
  const mios = new Set(me.data?.brutes.map((b) => b.slug) ?? []);
  const miLado = peleonesDe(replay).find((p) => mios.has(p.slug))?.side;
  const veredicto =
    miLado === undefined ? undefined : miLado === replay.winner ? 'Ganasteis' : 'Perdisteis';
  const fin = useFinCombate();
  const titulo = tituloDe(replay);
  const texto = <FightLog replay={replay} />;
  const lectura = useState(false);
  // Quien mira sin peleon en el combate lee "Ganan X y Y": la frase no repite los nombres.
  const resumen = resumenDelCombate(replay, { sinGanadorDelante: miLado === undefined });

  // De quien habla el titulo: los mios, o los que ganaron si no juego.
  const retratados = (miLado ?? replay.winner) === 'A' ? replay.teamA : replay.teamB;
  const enlaces = (
    <EnlacesFin url={window.location.href} titulo={titulo} alVerOtraVez={fin.verOtraVez} />
  );

  return (
    <Pagina
      sinAvisos
      sinOpinar={!fin.yaSeCerro}
      volver={{ a: '/2v2', texto: '2 contra 2' }}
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
            lectura={lectura}
          />
        }
      >
        <FightPlayer
          replay={replay}
          alTerminar={fin.alTerminar}
          otraVez={fin.otraVez}
          {...(fin.resultado !== undefined && { resultado: fin.resultado })}
          texto={texto}
          lectura={lectura}
        />
      </Suspense>

      {fin.yaTermino && (
        <Modal
          abierto={fin.abierto}
          alCerrar={fin.cerrar}
          className={claseFin(
            miLado === undefined ? undefined : miLado === replay.winner,
            fin.estreno,
          )}
          junto={
            <MedallaFin
              peleones={retratados}
              gano={miLado === undefined || miLado === replay.winner}
            />
          }
          // Lo que decidio el combate, como en el 1v1 (`FinCombate`).
          {...(resumen !== null && {
            bajada: <span className="fin-cronica">{resumen.texto}</span>,
          })}
          titulo={veredicto ?? cartelDeGanador(replay)}
          {...(!sinPeleon && {
            pie: (
              <>
                <div className="fin-accion">
                  <Link to="/2v2" className="boton principal">
                    {miLado === undefined ? 'Ir al 2v2' : 'Otro 2v2'}
                  </Link>
                </div>
                {enlaces}
              </>
            ),
          })}
        >
          {/* El enlace compartido es la puerta de entrada: quien no juega, crea aqui el suyo. */}
          {sinPeleon && (
            <div className="fin-ytu">
              <CrearAqui
                titulo="¿Y tú?"
                aviso="Pon un nombre y tendrás un peleón. Lo demás lo deciden él y la mala suerte."
              />
              {enlaces}
            </div>
          )}
        </Modal>
      )}
    </Pagina>
  );
}
