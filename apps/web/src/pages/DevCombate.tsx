/**
 * Solo en desarrollo (`pnpm dev`): un combate de nivel alto simulado en el
 * navegador a partir de una semilla, pintado con la pantalla de combate de
 * verdad. La base local solo tiene peleones de nivel 1 que pelean a punos, y
 * asi no habia forma de ver mañas, armas rotas, desarmes ni la mayoria de los
 * resumenes sin desplegar. No habla con el servidor ni guarda nada, y con
 * `import.meta.env.DEV` no entra en el build de produccion.
 */
import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import {
  createBrute,
  ENGINE_VERSION,
  growTo,
  maxHpFor,
  mulberry32,
  PUNTOS_PRECIO,
  simulate,
  simulateTeams,
  xpForLevel,
  type Brute,
} from '@camorra/engine';
import type { DuoReplay, FightReplay, Recomendada } from '@camorra/shared';
import { VistaCombate } from './Fight.js';
import type { ResultadoReciente } from '../FinCombate.js';
import { useQueryClient } from '@tanstack/react-query';
import { VistaDuo } from './DuoFight.js';
import { resumenDelCombate } from '../fightLines.js';

const NOMBRES = ['Huaso', 'Zurda', 'Chirlo', 'Brava', 'Terco', 'Lola', 'Pelón', 'Pilla'];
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
    pendingManas: false,
    puntosPorRepartir: 0,
    cambioAspecto: false,
    pendingOutfit: false,
    nextResetAt: new Date(0).toISOString(),
    rank: null,
    racha: null,
    rachas: null,
    cinta: null,
    podios: null,
    vecesPrimero: 0,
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
    rachas: { antesA: 0, antesB: 0, matagigantesAntesA: 0, matagigantesAntesB: 0, rivalAntesAB: 0 },
    botA: true,
    botB: true,
    log: r.log,
  };
}

/** Lo mismo en 2v2 (`?modo=2v2`): cuatro peleones del mismo nivel, uno con bicho. */
function duoDePrueba(semilla: number): DuoReplay {
  const rng = mulberry32(semilla);
  const nivel = 3 + (semilla % 25);
  const nombre = (i: number) =>
    `${NOMBRES[(semilla + i * 3) % NOMBRES.length]} ${APODOS[(semilla + i) % APODOS.length]}`;
  const [a0, a1, b0, b1] = [0, 1, 2, 3].map((i) => growTo(createBrute(nombre(i)), nivel, rng)) as [
    Brute,
    Brute,
    Brute,
    Brute,
  ];
  const conBicho = { ...a1, pets: semilla % 2 === 0 ? ['mastin'] : a1.pets };
  const r = simulateTeams([a0, conBicho], [b0, b1], semilla);
  return {
    id: `dev-2v2-${semilla}`,
    createdAt: new Date(0).toISOString(),
    seed: semilla,
    engineVersion: ENGINE_VERSION,
    winner: r.winner,
    teamA: [perfil(a0), perfil(conBicho)],
    teamB: [perfil(b0), perfil(b1)],
    log: r.log,
  };
}

function DevDuo({ semilla }: { semilla: number }) {
  const replay = useMemo(() => duoDePrueba(semilla), [semilla]);
  return (
    <VistaDuo
      key={semilla}
      replay={replay}
      extra={
        <p className="fila apagado">
          <Link to={`/dev/combate/${semilla - 1}?modo=2v2`}>← Semilla {semilla - 1}</Link>
          <span>
            2v2 · semilla {semilla} · nivel {replay.teamA[0].level}
          </span>
          <Link to={`/dev/combate/${semilla + 1}?modo=2v2`}>Semilla {semilla + 1} →</Link>
        </p>
      }
    />
  );
}

export function DevCombatePage() {
  const { semilla: texto = '1' } = useParams();
  const [params] = useSearchParams();
  const semilla = Number.isInteger(Number(texto)) ? Number(texto) : 1;
  if (params.get('modo') === '2v2') return <DevDuo semilla={semilla} />;
  return <Dev1v1 semilla={semilla} />;
}

/**
 * `?dueno=sube|gano|perdio|rival|gratis|agotado|vieja|visita|ajena`: el final como lo ve el dueño
 * de uno de los dos, al acabar o mirando una pelea de otro dia (`vieja`), alguien sin peleon
 * (`visita`) o alguien con uno que no peleo aqui (`ajena`), sin servidor. Siembra la cache de `me`, de la ficha y de las recomendadas con lo que devolveria la
 * API justo despues de pelear.
 */
const DUENOS = [
  'sube',
  'gano',
  'perdio',
  'rival',
  'gratis',
  'agotado',
  'vieja',
  'visita',
  'ajena',
] as const;
type Dueno = (typeof DUENOS)[number];

/** Las que elegiria el motor en cada caso: la gratis, la revancha y quien va por encima. */
function recomendadasDePrueba(dueno: Dueno, contrario: FightReplay['snapshotA']): Recomendada[] {
  const otro = (nombre: string) =>
    perfil(growTo(createBrute(nombre), contrario.level, mulberry32(nombre.length)));
  const gratis: Recomendada = {
    motivo: 'gratis',
    rival: otro('Ceferino Trapo'),
    puesto: null,
    precio: null,
  };
  // La del combate no viene: la excluye el modal, que ya la ofrece.
  const revancha: Recomendada = {
    motivo: 'revancha',
    rival: otro('Lola del Puerto'),
    puesto: null,
    precio: null,
  };
  const puesto: Recomendada = {
    motivo: 'puesto',
    rival: otro('Jacinta Malaspulgas'),
    puesto: 3,
    precio: 'podio',
  };
  if (dueno === 'gano') return [gratis, revancha, puesto];
  if (dueno === 'perdio') return [gratis, revancha, puesto];
  if (dueno === 'rival') return [revancha, puesto];
  return dueno === 'gratis' ? [gratis] : [];
}

function useDueno(replay: FightReplay, dueno: Dueno | null): ResultadoReciente | undefined {
  const cliente = useQueryClient();
  const [resultado] = useState((): ResultadoReciente | undefined => {
    if (dueno === null) return undefined;
    const dias = { seguidos: 0, mejor: 0, jugoHoy: true };
    if (dueno === 'visita') {
      cliente.setQueryData(['me'], { brutes: [], account: null, dias });
      return undefined;
    }
    if (dueno === 'ajena') {
      const suyo = { ...perfil(createBrute('Matías Puñetas')), isBot: false, fightsLeftToday: 3 };
      cliente.setQueryData(['me'], { brutes: [suyo], account: null, dias });
      return undefined;
    }
    // 'rival': perdio la gratis contra el rival del dia, que da 1 de mas.
    const extra = dueno === 'rival' ? 1 : 0;
    const gana = dueno !== 'perdio' && dueno !== 'rival' && dueno !== 'vieja';
    const lado = replay.winner === (gana ? 'A' : 'B') ? 'A' : 'B';
    const snap = lado === 'A' ? replay.snapshotA : replay.snapshotB;
    const sube = dueno === 'sube';
    const level = sube ? snap.level + 1 : snap.level;
    const req = xpForLevel(snap.level);
    const mio = {
      ...snap,
      level,
      xp: sube ? 0 : Math.min(req - 1, dueno === 'perdio' ? 12 : 11),
      xpToNextLevel: xpForLevel(level),
      isBot: false,
      pendingLevelUp: sube,
      fightsLeftToday:
        dueno === 'agotado' || dueno === 'gratis' || sube ? 0 : dueno === 'perdio' ? 2 : 3,
      nextResetAt: new Date(Date.now() + 6 * 3600_000 + 12 * 60_000).toISOString(),
    };
    cliente.setQueryData(['me'], { brutes: [mio], account: null, dias });
    cliente.setQueryData(['brute', mio.slug], mio);
    const pierde = dueno === 'perdio' || dueno === 'rival';
    const contrario = lado === 'A' ? replay.snapshotB : replay.snapshotA;
    cliente.setQueryData(['recomendadas', mio.slug, pierde ? [contrario.slug] : []], {
      recomendadas: recomendadasDePrueba(dueno, contrario),
      vencidos: [],
    });
    // La racha: 4 seguidas al ganar y subir, 5 al ganar, cortada de 5 al perder.
    const antes = sube || dueno === 'agotado' ? 3 : 4;
    replay.rachas =
      lado === 'A' ? { ...replay.rachas, antesA: antes } : { ...replay.rachas, antesB: antes };
    if (dueno === 'vieja') return undefined;
    const precio = dueno === 'gano' ? 'primero' : sube ? 'podio' : null;
    return {
      slug: mio.slug,
      won: gana,
      xpGained: gana ? 3 : 2 + extra,
      xpExtra: extra,
      leveledUp: sube,
      precio,
      puntos: (gana ? 3 : 2 + extra) + (precio === null ? 0 : PUNTOS_PRECIO),
    };
  });
  return resultado;
}

function Dev1v1({ semilla }: { semilla: number }) {
  const [params] = useSearchParams();
  const replay = useMemo(() => combateDePrueba(semilla), [semilla]);
  const resumen = resumenDelCombate(replay);
  const pedido = params.get('dueno');
  const dueno = DUENOS.find((d) => d === pedido) ?? null;
  const resultado = useDueno(replay, dueno);

  return (
    <VistaCombate
      // La clave vuelve a montar la escena entera al cambiar de semilla.
      key={semilla}
      replay={replay}
      {...(resultado !== undefined && { resultado })}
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
