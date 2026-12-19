import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'react-router';
import type { FightReplay } from '@camorra/shared';
import { Esqueleto, Hueco } from '../Esqueleto.js';
import { api, ApiError } from '../api.js';
import { Boton, Pagina, useVolverAPortada } from '../ui.js';
import { FightLog } from '../FightLog.js';
import { EscenaCombate } from '../EscenaCombate.js';
import { NadieAqui } from '../Escenario.js';
import { useMe } from '../hooks.js';
import {
  EnlacesCombate,
  FinCombate,
  resultadoDe,
  type ResultadoReciente,
  useFinCombate,
  useSlugMio,
} from '../FinCombate.js';
import { tieneFrases } from '../fightLines.js';
import { peleonesDe } from '../combate.js';

// Pixi y GSAP son la mitad del peso del bundle y solo se usan en esta pantalla.
const cargarPlayer = () => import('../FightPlayer.js');
const FightPlayer = lazy(() => cargarPlayer().then((m) => ({ default: m.FightPlayer })));

export function FightPage() {
  const { id = '' } = useParams();
  const volver = useVolverAPortada();
  const fight = useQuery({ queryKey: ['fight', id], queryFn: () => api.fight(id) });
  // El reproductor se pide a la vez que el combate, no despues: `lazy` no lo
  // pediria hasta pintarlo, y eso es cuando ya han llegado los datos. En un
  // movil son dos viajes seguidos en vez de dos a la vez.
  useEffect(() => {
    void cargarPlayer();
  }, []);

  if (fight.isPending)
    return (
      <Pagina
        sinAvisos
        pegada
        esperando
        volver={volver}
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
  if (fight.error) {
    // Solo un 404 dice que no existe. Un corte de red o un fallo del servidor no
    // significa eso, y decirlo mandaba a casa a quien solo tenia que reintentar.
    const noExiste = fight.error instanceof ApiError && fight.error.status === 404;
    const salidas = (
      <div className="fila">
        {!noExiste && (
          <Boton tipo="principal" onClick={() => void fight.refetch()}>
            Reintentar
          </Boton>
        )}
        <Link to="/" className={noExiste ? 'boton' : undefined}>
          Volver al principio
        </Link>
      </div>
    );
    return (
      <Pagina sinAvisos>
        {noExiste ? (
          <NadieAqui titulo="Ese combate no existe">{salidas}</NadieAqui>
        ) : (
          <>
            <h1>No se ha podido cargar el combate</h1>
            {salidas}
          </>
        )}
      </Pagina>
    );
  }

  return <VistaCombate key={id} replay={fight.data} />;
}

/**
 * El combate ya cargado: escena, tarjeta del final y texto. Aparte de la carga
 * para que la pagina de desarrollo (`/dev/combate/:semilla`) pinte lo mismo con
 * un combate simulado en el navegador.
 */
export function VistaCombate({
  replay,
  extra,
  resultado,
}: {
  replay: FightReplay;
  extra?: ReactNode;
  /** Solo para /dev/combate: lo que traeria el estado de la navegacion al pelear. */
  resultado?: ResultadoReciente;
}) {
  const me = useMe();
  const location = useLocation();
  const reciente = resultado ?? resultadoDe(location.state);
  const slugMio = useSlugMio(replay, reciente);
  const fin = useFinCombate();
  const { snapshotA, snapshotB } = replay;
  const titulo = `${snapshotA.name} contra ${snapshotB.name}`;
  // Un lienzo no lo lee un lector de pantalla: el texto es el respaldo. Lo abre
  // la barra del reproductor.
  const texto = <FightLog replay={replay} />;
  const conFrases = tieneFrases(replay.log);

  return (
    <Pagina
      sinAvisos
      volver={{ a: `/b/${snapshotA.slug}`, texto: snapshotA.name }}
      cabecera={{
        titulo,
        compacta: true,
        // Quien llega por un enlace sin peleon no sabe donde esta: una linea basta.
        // Al que ya juega le sobra, y empujaba la arena hacia abajo.
        ...(me.data?.brutes.length === 0 && {
          bajada: 'En Camorra cada peleón sale de un nombre y pelea solo. Esto es lo que pasó.',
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
        <FinCombate
          replay={replay}
          reciente={reciente}
          abierto={fin.abierto}
          estreno={fin.estreno}
          alCerrar={fin.cerrar}
          alVerOtraVez={fin.verOtraVez}
        />
      )}

      {/* Bajo la escena mientras se ve; al acabar van dentro del modal del final. */}
      {!fin.yaTermino && <EnlacesCombate replay={replay} slugMio={slugMio} />}
    </Pagina>
  );
}
