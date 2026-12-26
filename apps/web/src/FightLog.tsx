/**
 * El combate en texto, un renglon por turno. Va con la escena: destaca el turno que se ve y, al
 * tocar uno, la pelea salta a el. Sin escena (`SinEscena`) es la pelea entera, quieta.
 */
import { useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { buildTurnos, type Turno } from './fightLines.js';
import { cartelDeGanador, peleonesDe, type CualquierCombate } from './combate.js';
import { Sincronia } from './EscenaCombate.js';

/** Lo que espera la lista a quien la movio a mano antes de volver a seguir la pelea. */
const RESPETO = 5000;

export function FightLog({ replay }: { replay: CualquierCombate }) {
  const sincronia = useContext(Sincronia);
  const turnos = useMemo(() => buildTurnos(replay), [replay]);
  const peleones = peleonesDe(replay);
  // En 2v2 la vida va por parejas, "60·51 – 60·54": contar posiciones de cuatro despista.
  const deA = peleones.filter((p) => p.side === 'A').length;
  const porParejas = (valores: readonly (string | number)[], junta: string): string =>
    deA > 1
      ? `${valores.slice(0, deA).join(junta)} – ${valores.slice(deA).join(junta)}`
      : valores.join(junta);

  // Un turno sin texto (alguien que no pudo hacer nada) deja destacado el anterior.
  const actual =
    sincronia === null ? undefined : turnos.filter((t) => t.n <= sincronia.turno).at(-1)?.n;
  const caja = useRef<HTMLDivElement>(null);
  const tocada = useRef(-RESPETO);
  const abierto = sincronia?.abierto ?? false;
  useEffect(() => {
    const lista = caja.current;
    if (lista === null || !abierto || performance.now() - tocada.current < RESPETO) return;
    const renglon = lista.querySelector<HTMLElement>('[aria-current]');
    // Centrado; si no cabe entero (pasa en el 2v2), desde su principio.
    // La lista y no `scrollIntoView`, que moveria tambien la pagina y se llevaria la escena.
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    lista.scrollTo({
      top:
        renglon === null
          ? 0
          : renglon.offsetTop - Math.max(0, lista.clientHeight - renglon.offsetHeight) / 2,
      behavior: quieto ? 'auto' : 'smooth',
    });
  }, [actual, abierto]);
  const tocar = (): void => {
    tocada.current = performance.now();
  };

  const contenido = (turno: Turno): ReactNode => (
    <>
      <span>
        {turno.quien !== '' && turno.texto.startsWith(`${turno.quien} `) ? (
          <>
            <strong>{turno.quien}</strong>
            {turno.texto.slice(turno.quien.length)}
          </>
        ) : (
          turno.texto
        )}
      </span>
      {/* La vida de los dos al acabar el turno: el marcador, pero leido. */}
      <span className="transcripcion-vida">{porParejas(turno.vidas, '·')}</span>
    </>
  );

  return (
    <div className="log" ref={caja} onWheel={tocar} onTouchMove={tocar}>
      <p className="apagado transcripcion-leyenda">
        Cada línea es un turno. Los números son lo que quita cada golpe. A la derecha, la vida que
        les queda:{' '}
        {porParejas(
          peleones.map((p) => p.name),
          ' · ',
        )}
        .{sincronia !== null && ' Toca un turno para verlo en la pelea.'}
      </p>
      <ol className="transcripcion">
        {turnos.map((turno) => (
          <li key={turno.n} aria-current={turno.n === actual ? 'step' : undefined}>
            {sincronia === null ? (
              <div className="transcripcion-turno">{contenido(turno)}</div>
            ) : (
              <button
                type="button"
                className="transcripcion-turno"
                onClick={() => {
                  tocada.current = -RESPETO;
                  sincronia.irATurno(turno.n);
                }}
              >
                {contenido(turno)}
              </button>
            )}
          </li>
        ))}
      </ol>
      <p className="transcripcion-final">
        <strong>{cartelDeGanador(replay)}.</strong>
      </p>
    </div>
  );
}
