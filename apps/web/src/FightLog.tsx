/**
 * El combate entero en texto, de una vez. Es la alternativa al lienzo para quien
 * no lo ve, y para quien quiere leerlo: antes era un segundo reproductor con sus
 * propios cuatro botones, sin sincronizar con el lienzo, y habia que darle al
 * play tambien aqui.
 */
import { useMemo } from 'react';
import { buildTurnos } from './fightLines.js';
import { cartelDeGanador, peleonesDe, type CualquierCombate } from './combate.js';

export function FightLog({ replay }: { replay: CualquierCombate }) {
  const turnos = useMemo(() => buildTurnos(replay), [replay]);
  const peleones = peleonesDe(replay);
  // En 2v2 la vida va por parejas, "60·51 – 60·54": contar posiciones de cuatro despista.
  const deA = peleones.filter((p) => p.side === 'A').length;
  const porParejas = (valores: readonly (string | number)[], junta: string): string =>
    deA > 1
      ? `${valores.slice(0, deA).join(junta)} – ${valores.slice(deA).join(junta)}`
      : valores.join(junta);

  return (
    <div className="log">
      <p className="apagado transcripcion-leyenda">
        Cada línea es un turno. Los números son lo que quita cada golpe. A la derecha, la vida que
        les queda:{' '}
        {porParejas(
          peleones.map((p) => p.name),
          ' · ',
        )}
        .
      </p>
      <ol className="transcripcion">
        {turnos.map((turno, i) => (
          <li key={i}>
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
            <span className="transcripcion-vida apagado">{porParejas(turno.vidas, '·')}</span>
          </li>
        ))}
      </ol>
      <p className="transcripcion-final">
        <strong>{cartelDeGanador(replay)}.</strong>
      </p>
    </div>
  );
}
