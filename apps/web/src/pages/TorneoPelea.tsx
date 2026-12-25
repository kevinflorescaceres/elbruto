/**
 * La repeticion de una pelea del torneo. Publica, como la de un 2v2 (`DuoFight.tsx`), y con su
 * mismo final: aqui tampoco hay experiencia, revancha ni peleas del dia que contar.
 */
import { lazy, Suspense, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { nombreDeRonda } from '@camorra/engine';
import type { TorneoReplay } from '@camorra/shared';
import { api } from '../api.js';
import { CargaCombate } from '../CargaCombate.js';
import { cartelDeGanador, peleonesDe, tituloDe } from '../combate.js';
import { CompartirEnlace } from '../CompartirEnlace.js';
import { CrearAqui } from '../CrearPeleon.js';
import { EscenaCombate } from '../EscenaCombate.js';
import { resumenDelCombate, tieneFrases } from '../fightLines.js';
import { FightLog } from '../FightLog.js';
import { claseFin, useFinCombate, veredictoDe, VerOtraVez } from '../FinCombate.js';
import { useMe } from '../hooks.js';
import { Modal } from '../Modal.js';
import { fechaDe, textoDeRonda } from '../torneo.js';
import { Pagina } from '../ui.js';

const cargarPlayer = () => import('../FightPlayer.js');
const FightPlayer = lazy(() => cargarPlayer().then((m) => ({ default: m.FightPlayer })));

export function TorneoPeleaPage() {
  const { id = '' } = useParams();
  const pelea = useQuery({ queryKey: ['torneoPelea', id], queryFn: () => api.torneoPelea(id) });
  useEffect(() => {
    void cargarPlayer();
  }, []);

  if (pelea.isPending || pelea.error)
    return (
      <CargaCombate
        error={pelea.error}
        reintentar={() => void pelea.refetch()}
        volver={{ a: '/torneo', texto: 'Torneo' }}
        ir="Ir al torneo"
        conBajada
      />
    );
  return <VistaPelea replay={pelea.data} />;
}

/** Al cuadro por la ronda de esta pelea. Si es de otro dia, a secas: el de hoy es otro. */
function useCuadro({ dia, ronda }: TorneoReplay): string {
  // Solo lo ya cargado, sin pedirlo; suscrito, para que no caduque mientras se ve la pelea.
  const { data } = useQuery({ queryKey: ['torneo'], queryFn: api.torneo, enabled: false });
  return data?.hoy?.dia === dia ? `/torneo?ronda=${ronda}` : '/torneo';
}

function VistaPelea({ replay }: { replay: TorneoReplay }) {
  const me = useMe();
  const cuadro = useCuadro(replay);
  const sinPeleon = me.data !== undefined && me.data.brutes.length === 0;

  const mios = new Set(me.data?.brutes.map((b) => b.slug) ?? []);
  const lados = peleonesDe(replay).filter((p) => mios.has(p.slug));
  // Una final puede ser entre dos mios: ni gane ni perdi.
  const gano = lados.length === 1 ? lados[0]?.side === replay.winner : undefined;
  const ganador = peleonesDe(replay).find((p) => p.side === replay.winner)?.name ?? '';
  const fin = useFinCombate();
  const titulo = tituloDe(replay);
  const ronda = `${nombreDeRonda(replay.ronda, replay.rondas)} del torneo del ${fechaDe(replay.dia)}`;
  const texto = <FightLog replay={replay} />;
  const conFrases = tieneFrases(replay.log);
  // Quien solo mira ya lee «Gana X» en el titulo: la frase no repite el nombre.
  const resumen = resumenDelCombate(replay, { sinGanadorDelante: gano === undefined });

  const compartir = (
    <CompartirEnlace
      url={`${window.location.origin}/torneo/pelea/${replay.id}`}
      titulo={titulo}
      texto={`${titulo}. ¿Quién ganó?`}
      dondeCopiar="de la barra de direcciones"
      textos={{ compartir: 'Compartir el combate', copiar: 'Copiar el enlace del combate' }}
      icono
    />
  );

  return (
    <Pagina
      sinAvisos
      volver={{ a: cuadro, texto: 'Torneo' }}
      cabecera={{
        titulo,
        compacta: true,
        bajada: sinPeleon
          ? `${ronda}. En Camorra cada peleón sale de un nombre y pelea solo.`
          : ronda,
      }}
      pegada
    >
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
          className={claseFin(gano, fin.estreno)}
          acciones={compartir}
          {...(resumen !== null && {
            bajada: <span className="fin-cronica">{resumen.texto}</span>,
          })}
          titulo={gano === undefined ? cartelDeGanador(replay) : veredictoDe(gano)}
          pie={
            <>
              <VerOtraVez alVerOtraVez={fin.verOtraVez} />
              <div className="fin-accion">
                <Link to={cuadro} className={sinPeleon ? 'boton' : 'boton principal'}>
                  Ver el cuadro
                </Link>
              </div>
            </>
          }
        >
          <p className="fin-linea">{textoDeRonda(replay, gano, ganador)}</p>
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
    </Pagina>
  );
}
