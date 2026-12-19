/**
 * La repeticion de un 2v2. Publica, como la de un 1v1: el enlace se comparte. El
 * modal del final es mas sencillo que el del 1v1: no hay experiencia ni peleas
 * del dia que contar.
 */
import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import type { DuoReplay } from '@camorra/shared';
import { Esqueleto, Hueco } from '../Esqueleto.js';
import { api, ApiError } from '../api.js';
import { Boton, Pagina } from '../ui.js';
import { FightLog } from '../FightLog.js';
import { EscenaCombate } from '../EscenaCombate.js';
import { NadieAqui } from '../Escenario.js';
import { CompartirEnlace } from '../CompartirEnlace.js';
import { CrearAqui } from '../CrearPeleon.js';
import { useMe } from '../hooks.js';
import { Modal } from '../Modal.js';
import { claseFin, useFinCombate, VerOtraVez } from '../FinCombate.js';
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
      <Pagina
        sinAvisos
        pegada
        esperando
        volver={{ a: '/2v2', texto: '2v2' }}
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
  const conFrases = tieneFrases(replay.log);
  // Quien mira sin peleon en el combate lee "Ganan X y Y": la frase no repite los nombres.
  const resumen = resumenDelCombate(replay, { sinGanadorDelante: miLado === undefined });

  const compartir = (icono: boolean) => {
    const boton = (
      <CompartirEnlace
        url={window.location.href}
        titulo={titulo}
        texto={`${titulo}. ¿Quién ganó?`}
        dondeCopiar="de la barra de direcciones"
        textos={{
          compartir: 'Compartir el combate',
          copiar: 'Copiar el enlace del combate',
        }}
        discreto={!icono}
        icono={icono}
      />
    );
    return icono ? boton : <div className="fila enlaces-combate">{boton}</div>;
  };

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
          alTerminar={fin.alTerminar}
          otraVez={fin.otraVez}
          {...(fin.resultado !== undefined && { resultado: fin.resultado })}
          texto={texto}
          conFrases={conFrases}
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
          acciones={compartir(true)}
          // Lo que decidio el combate, como en el 1v1 (`FinCombate`).
          {...(resumen !== null && {
            bajada: <span className="fin-cronica">{resumen.texto}</span>,
          })}
          titulo={veredicto ?? cartelDeGanador(replay)}
          {...(!sinPeleon && {
            pie: (
              <>
                <VerOtraVez alVerOtraVez={fin.verOtraVez} />
                {miLado !== undefined && (
                  <div className="fin-accion">
                    <Link to="/2v2" className="boton principal">
                      Otro 2v2
                    </Link>
                  </div>
                )}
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
            </div>
          )}
        </Modal>
      )}
      {!fin.yaTermino && compartir(false)}
    </Pagina>
  );
}
