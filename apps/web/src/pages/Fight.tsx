import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'react-router';
import type { FightReplay } from '@camorra/shared';
import { Esqueleto, Hueco } from '../Esqueleto.js';
import { api, ApiError } from '../api.js';
import { Boton, Pagina, useVolverAPortada } from '../ui.js';
import { FightLog } from '../FightLog.js';
import { EscenaCombate } from '../EscenaCombate.js';
import { adelantarReproductor, FightPlayer } from '../reproductor.js';
import { NadieAqui } from '../Escenario.js';
import { useMe } from '../hooks.js';
import { FinCombate, resultadoDe, type ResultadoReciente, useFinCombate } from '../FinCombate.js';
import { peleonesDe } from '../combate.js';

export function FightPage() {
  const { id = '' } = useParams();
  const volver = useVolverAPortada();
  const fight = useQuery({
    queryKey: ['fight', id],
    queryFn: () => api.fight(id),
    // Una pelea guardada no cambia: la que ya esta (tambien la del HTML) no se vuelve a pedir.
    staleTime: Infinity,
  });
  useEffect(adelantarReproductor, []);

  if (fight.isPending)
    return (
      <Pagina
        sinAvisos
        pegada
        esperando
        sinOpinar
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
  const fin = useFinCombate();
  const { snapshotA, snapshotB } = replay;
  // La vuelta: a mi peleon si pelea aqui. Quien mira una pelea ajena no viene de ninguna de las dos fichas.
  const portada = useVolverAPortada();
  const mio = [snapshotA, snapshotB].find((p) => me.data?.brutes.some((b) => b.slug === p.slug));
  const volver = mio === undefined ? portada : { a: `/b/${mio.slug}`, texto: mio.name };
  const titulo = `${snapshotA.name} contra ${snapshotB.name}`;
  // Un lienzo no lo lee un lector de pantalla: el texto es el respaldo. Lo abre
  // la barra del reproductor.
  const texto = <FightLog replay={replay} />;
  const lectura = useState(false);

  return (
    <Pagina
      sinAvisos
      sinOpinar={!fin.yaSeCerro}
      volver={volver}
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
        <FinCombate
          replay={replay}
          reciente={reciente}
          abierto={fin.abierto}
          estreno={fin.estreno}
          alCerrar={fin.cerrar}
          alVerOtraVez={fin.verOtraVez}
        />
      )}
    </Pagina>
  );
}
