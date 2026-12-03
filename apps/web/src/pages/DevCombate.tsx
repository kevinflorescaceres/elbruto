/**
 * Solo en desarrollo (`pnpm dev`): un combate de nivel alto simulado en el
 * navegador a partir de una semilla, pintado con la pantalla de combate de
 * verdad. La base local solo tiene peleones de nivel 1 que pelean a punos, y
 * asi no habia forma de ver mañas, armas rotas, desarmes ni la mayoria de los
 * resumenes sin desplegar. No habla con el servidor ni guarda nada, y con
 * `import.meta.env.DEV` no entra en el build de produccion.
 */
import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import {
  createBrute,
  ENGINE_VERSION,
  growTo,
  maxHpFor,
  mulberry32,
  simulate,
  xpForLevel,
  type Brute,
} from '@camorra/engine';
import type { FightReplay } from '@camorra/shared';
import { VistaCombate } from './Fight.js';
import { resumenDelCombate } from '../fightLines.js';

const NOMBRES = ['Tuerto', 'Zurda', 'Chirlo', 'Mellada', 'Rengo', 'Bizca', 'Pelón', 'Manca'];
const APODOS = ['del Arrabal', 'de la Cava', 'de Poniente', 'del Puerto', 'la Brava', 'el Rufo'];

/** La ficha que pide la pantalla, con lo que no importa aqui a cero. */
function perfil(b: Brute): FightReplay['snapshotA'] {
  return {
    ...b,
    xpToNextLevel: Math.max(1, xpForLevel(b.level + 1) - b.xp),
    maxHp: maxHpFor(b.endurance, b.level),
    wins: 0,
    losses: 0,
    isBot: true,
    fightsLeftToday: 0,
    pendingLevelUp: false,
    pendingOutfit: false,
    nextResetAt: new Date(0).toISOString(),
    rank: null,
    pupils: 0,
    master: null,
  };
}

/** Mismo numero, mismo combate: los dos peleones y el nivel salen de la semilla. */
function combateDePrueba(semilla: number): FightReplay {
  const rng = mulberry32(semilla);
  const nivel = 10 + (semilla % 21);
  const nombre = (i: number) =>
    `${NOMBRES[(semilla + i * 3) % NOMBRES.length]} ${APODOS[(semilla + i) % APODOS.length]}`;
  const a = growTo(createBrute(nombre(0)), nivel, rng);
  const b = growTo(createBrute(nombre(1)), nivel, rng);
  const r = simulate(a, b, semilla);
  return {
    id: `dev-${semilla}`,
    createdAt: new Date(0).toISOString(),
    seed: semilla,
    engineVersion: ENGINE_VERSION,
    winner: r.winner,
    snapshotA: perfil(a),
    snapshotB: perfil(b),
    log: r.log,
  };
}

export function DevCombatePage() {
  const { semilla: texto = '1' } = useParams();
  const semilla = Number.isInteger(Number(texto)) ? Number(texto) : 1;
  const replay = useMemo(() => combateDePrueba(semilla), [semilla]);
  const resumen = resumenDelCombate(replay);

  return (
    <VistaCombate
      // La clave vuelve a montar la escena entera al cambiar de semilla.
      key={semilla}
      replay={replay}
      extra={
        <p className="fila apagado">
          <Link to={`/dev/combate/${semilla - 1}`}>← Semilla {semilla - 1}</Link>
          <span>
            Semilla {semilla} · nivel {replay.snapshotA.level} · {resumen?.momento ?? 'sin resumen'}
          </span>
          <Link to={`/dev/combate/${semilla + 1}`}>Semilla {semilla + 1} →</Link>
        </p>
      }
    />
  );
}
