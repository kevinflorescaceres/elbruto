import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'react-router';
import type { FightReplay } from '@camorra/shared';
import { api, ApiError } from '../api.js';
import { Boton, Pagina } from '../ui.js';
import { FightLog } from '../FightLog.js';
import { EscenaCombate } from '../EscenaCombate.js';
import { NadieAqui } from '../Escenario.js';
import { CrearAqui } from '../CrearPeleon.js';
import { useMe } from '../hooks.js';
import { CompartirEnlace } from '../CompartirEnlace.js';
import { FinCombate, resultadoDe } from '../FinCombate.js';

// Pixi y GSAP son la mitad del peso del bundle y solo se usan en esta pantalla.
const cargarPlayer = () => import('../FightPlayer.js');
const FightPlayer = lazy(() => cargarPlayer().then((m) => ({ default: m.FightPlayer })));

export function FightPage() {
  const { id = '' } = useParams();
  const fight = useQuery({ queryKey: ['fight', id], queryFn: () => api.fight(id) });
  // El reproductor se pide a la vez que el combate, no despues: `lazy` no lo
  // pediria hasta pintarlo, y eso es cuando ya han llegado los datos. En un
  // movil son dos viajes seguidos en vez de dos a la vez.
  useEffect(() => {
    void cargarPlayer();
  }, []);

  if (fight.isPending)
    return (
      <Pagina>
        <p className="apagado">Cargando…</p>
      </Pagina>
    );
  if (fight.error) {
    // Solo un 404 dice que no existe. Un corte de red o un fallo del servidor no
    // significa eso, y decirlo mandaba a casa a quien solo tenia que reintentar.
    const noExiste = fight.error instanceof ApiError && fight.error.status === 404;
    const volver = (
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
      <Pagina>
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

  return <VistaCombate replay={fight.data} />;
}

/**
 * El combate ya cargado: escena, tarjeta del final y texto. Aparte de la carga
 * para que la pagina de desarrollo (`/dev/combate/:semilla`) pinte lo mismo con
 * un combate simulado en el navegador.
 */
export function VistaCombate({ replay, extra }: { replay: FightReplay; extra?: ReactNode }) {
  const me = useMe();
  const location = useLocation();
  const [terminado, setTerminado] = useState(false);
  // La tarjeta del final se queda tras el primer final: volver a verlo no debe
  // quitarle a nadie "Buscar pelea" ni el "¿Y tú?".
  const [yaTermino, setYaTermino] = useState(false);
  const finTitulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (terminado) setYaTermino(true);
  }, [terminado]);
  // Al acabar se va la barra del reproductor, y con ella el foco si estaba en
  // "Ir al final": pasa al resultado. Y si la tarjeta queda bajo el pliegue (en
  // escritorio queda justo debajo), se trae a la vista.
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
  const { snapshotA, snapshotB } = replay;
  const titulo = `${snapshotA.name} contra ${snapshotB.name}`;

  return (
    <Pagina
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
          <EscenaCombate nombres={[snapshotA.name, snapshotB.name]} pie="Montando la escena…" />
        }
      >
        <FightPlayer replay={replay} alTerminar={setTerminado} />
      </Suspense>

      {yaTermino && (
        <FinCombate replay={replay} reciente={resultadoDe(location.state)} refTitulo={finTitulo} />
      )}

      {/* Quien llega por el enlace y no tiene peleon: el suyo, aqui mismo. Al final,
          cuando ya ha visto el golpe que lo decide: antes se lo pedia a mitad. */}
      {yaTermino && me.data !== undefined && me.data.brutes.length === 0 && (
        <div className="combate-ytu">
          <CrearAqui
            titulo="¿Y tú?"
            aviso="Pon un nombre y tendrás un peleón. Lo demás lo deciden él y la mala suerte."
          />
        </div>
      )}

      <details className="combate-texto">
        {/* Un lienzo no lo lee un lector de pantalla: el texto es el respaldo. */}
        <summary>Ver el combate en texto</summary>
        <div className="combate-texto-cuerpo">
          <FightLog replay={replay} />
        </div>
      </details>

      {/* Al acabar, compartir sube al panel del final: aqui sobraria repetido. */}
      <div className="fila combate-acciones">
        {yaTermino ? (
          <Link to={`/b/${snapshotB.slug}`} className="apagado">
            Ver a {snapshotB.name}
          </Link>
        ) : (
          <CompartirEnlace
            url={window.location.href}
            titulo={titulo}
            dondeCopiar="de la barra de direcciones"
          >
            <Link to={`/b/${snapshotB.slug}`} className="apagado">
              Ver a {snapshotB.name}
            </Link>
          </CompartirEnlace>
        )}
      </div>
    </Pagina>
  );
}
