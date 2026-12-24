/**
 * Script de balance, version 3 (PLAN.md §6, combate.md).
 *
 *   pnpm balance              todo, niveles 1-30
 *   pnpm balance 5000 8       5000 combates al azar, todos a nivel 8
 *   pnpm balance --completo   todas las muestras por 10 (unos 4 minutos)
 *
 * El veredicto (codigo de salida 1) sale de las medidas que miden algo justo:
 * elegir un elemento frente a 3 puntos (contra el clon), las categorias de arma
 * cara a cara, el tope de turnos y el lado A del 2v2. La tabla de "quien lo
 * tiene contra quien no" se sigue imprimiendo, pero no cuenta: esta sesgada
 * (quien tiene mas elementos tiene menos estadisticas). Los objetivos de
 * sensacion (niveles 1 a 100) y las salidas de nivel 1 son avisos: los
 * ajustamos nosotros y no rompen nada. Una eleccion a menos de 2 puntos del borde se
 * repite con otra semilla y 15000 combates, y cuenta la media; lo mismo las categorias
 * y el lado A. `--completo` multiplica todas las muestras por 10.
 *
 * Desde la version 3 tambien mide lo que antes se daba por supuesto, sin contar para el
 * veredicto: cuanto depende la eleccion de como crecen los peleones, las categorias
 * por encima del nivel 1, los rivales de otro nivel, y la sensacion con bichos y en 2v2.
 */
import { createBrute, growTo, STATS } from './brute.js';
import { PETS, SKILLS, WEAPONS } from './catalog.js';
import { NIVELES_ABAJO, NIVELES_ARRIBA } from './emparejamiento.js';
import { mulberry32, randInt } from './prng.js';
import {
  frenteAPuntos,
  frenteAPuntosEnCampo,
  medir,
  medirEquipos,
  medirRotacion,
  porCategoria,
  porDiferencia,
  porEstrategia,
  salidasNivel1,
  valorDeTresPuntos,
} from './sensacion.js';
import { simulate, simulateTeams } from './simulate.js';
import type { Brute } from './types.js';

/**
 * `pnpm balance --completo`: todas las muestras por 10 (unos 4 minutos). Para
 * correrlo a mano antes de un cambio de motor; CI corre el normal.
 */
const COMPLETO = process.argv.includes('--completo');
const POR = COMPLETO ? 10 : 1;
const posicionales = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const FIGHTS = Number(posicionales[0] ?? 10_000) * POR;
/** `pnpm balance 5000 8` fija el nivel; sin el, niveles 1-30 mezclados. */
const FIXED_LEVEL = posicionales[1] === undefined ? undefined : Number(posicionales[1]);
const MAX_LEVEL = 30;

/** Niveles de la eleccion: los que se juegan hoy (3, 5, 8) y los de despues (10, 20). */
const NIVELES_ELECCION = [3, 5, 8, 10, 20];
const NIVELES_PUNTO = [1, 3, 5, 8, 10, 20];
/** Sensacion: el principio, la beta de hoy y lo que se alcanza en uno, dos y cuatro meses de juego diario. */
const NIVELES_SENSACION = [1, 10, 15, 20, 30, 50, 100];
const NIVELES_CATEGORIA = [5, 10, 20];
const NIVELES_DIFERENCIA = [3, 8, 15];
const NIVELES_ESTRATEGIA = [10, 20, 30, 50];
/** Seguir un plan no debe ganar siempre ni condenarte. Aviso, por ahora. */
const BANDA_ESTRATEGIA: [number, number] = [40, 60];
const NIVELES_ROTACION = [5, 10, 15, 20];
/** Rotar es cuestion de gusto: ni premia ni castiga (motor 9). Avisos. */
const BANDA_A_VECES: [number, number] = [47, 53];
const BANDA_MUCHO: [number, number] = [45, 55];
const NIVELES_2V2 = [5, 10, 20];
/** Poblaciones que se alejan del 50/50 de `growTo`: cada cuanto se elige el elemento. */
const POBLACIONES = [25, 75];
const NIVELES_POBLACION = [5, 10, 20];
const BANDA_ELECCION: [number, number] = [35, 65];
const BANDA_CATEGORIA: [number, number] = [40, 60];
const BANDA_LADO_A: [number, number] = [35, 65];
const TOPE_MAXIMO = 0.5;
/**
 * Combates por eleccion: 6000 dan unos ±1,2 puntos (con 1500 eran ±2,5 y el
 * Camote a nivel 8 daba 33,4%, 36,0% o 33,8% segun la semilla y la muestra).
 */
const COMBATES_ELECCION = COMPLETO ? 15_000 : 6_000;
/**
 * Una eleccion a menos de esto del borde, por dentro o por fuera, se repite con
 * otra semilla y 15000 combates, y cuenta la media de las dos medidas
 * (ponderada). Son unos 135 controles: alguno cae del lado malo por azar, y
 * repetir solo lo que sale fuera dejaba pasar lo que entra por suerte.
 */
const ZONA_DUDOSA = 2;
const COMBATES_REPETICION = 15_000;
/** Salidas de nivel 1 (avisos): cada mana y cada estadistica alta, y la distancia entre estadisticas. */
const BANDA_SALIDA: [number, number] = [40, 60];
const DISTANCIA_MAXIMA_ALTAS = 10;

/** Lo que rompe el balance (salida 1) y lo que solo conviene mirar. */
const errores: string[] = [];
/** Elecciones cerca del borde que se repitieron, con lo que salio. */
const repetidas: string[] = [];
const repetidasCategoria: string[] = [];
const avisos: string[] = [];

const fuera = (valor: number, [min, max]: [number, number]): boolean => valor < min || valor > max;
/** A menos de `ZONA_DUDOSA` puntos de un borde de la banda (la de eleccion si no se dice), por dentro o por fuera. */
const dudosa = (valor: number, banda = BANDA_ELECCION): boolean =>
  banda.some((borde) => Math.abs(valor - borde) < ZONA_DUDOSA);
const marca = (valor: number, banda: [number, number]): string =>
  fuera(valor, banda) ? `  <-- fuera de [${banda[0]}, ${banda[1]}]` : '';
const porcentaje = (valor: number): string => `${valor.toFixed(1)}%`;
const puntos = (valor: number): string => `${valor >= 0 ? '+' : ''}${valor.toFixed(1)}`;

/** El lado A en `combates` peleas al azar: solo para repetir una medida cerca del borde. */
function repetirLadoA(combates: number, equipos: boolean): number {
  const otro = mulberry32(0x1ad0a);
  let ganaA = 0;
  for (let i = 0; i < combates; i++) {
    const level = FIXED_LEVEL ?? randInt(otro, equipos ? 3 : 1, MAX_LEVEL);
    const uno = (n: string): Brute => growTo(createBrute(`rep-${i}-${n}`), level, otro);
    const semilla = (): number => randInt(otro, 0, 2 ** 30);
    const r = equipos
      ? simulateTeams([uno('a0'), uno('a1')], [uno('b0'), uno('b1')], semilla())
      : simulate(uno('a0'), uno('b0'), semilla());
    if (r.winner === 'A') ganaA += 1;
  }
  return (ganaA / combates) * 100;
}

/** Apunta el lado A si sale de su banda; cerca del borde, se repite y cuenta la media. */
function juzgarLadoA(que: string, tasa: number, combates: number, equipos: boolean): void {
  let final = tasa;
  if (dudosa(tasa, BANDA_LADO_A)) {
    const otra = repetirLadoA(COMBATES_REPETICION, equipos);
    final = (tasa * combates + otra * COMBATES_REPETICION) / (combates + COMBATES_REPETICION);
    console.log(`  ${que} lado A repetido: ${porcentaje(otra)}; media ${porcentaje(final)}`);
  }
  if (fuera(final, BANDA_LADO_A)) errores.push(`${que} lado A = ${porcentaje(final)}`);
}

const names = new Map<string, string>([
  ...WEAPONS.map((w) => [w.id, `arma     ${w.name}`] as const),
  ...SKILLS.map((s) => [s.id, `habilid. ${s.name}`] as const),
  ...PETS.map((p) => [p.id, `mascota  ${p.name}`] as const),
]);
const nombre = (id: string): string => names.get(id) ?? id;

// --- 1. Combates al azar: duracion, lado A y la tabla sesgada (informativa) ---

const tallies = new Map<string, { fights: number; wins: number }>();
function record(key: string, won: boolean): void {
  const tally = tallies.get(key) ?? { fights: 0, wins: 0 };
  tally.fights += 1;
  if (won) tally.wins += 1;
  tallies.set(key, tally);
}
const owned = (brute: Brute): Set<string> =>
  new Set([...brute.weapons, ...brute.skills, ...brute.pets]);

const rng = mulberry32(20260917);
let totalTurns = 0;
let capped = 0;
let winsA = 0;

for (let i = 0; i < FIGHTS; i++) {
  const level = FIXED_LEVEL ?? randInt(rng, 1, MAX_LEVEL);
  const a = growTo(createBrute(`bal-${i}-a`), level, rng);
  const b = growTo(createBrute(`bal-${i}-b`), level, rng);

  const result = simulate(a, b, randInt(rng, 0, 2 ** 30));
  totalTurns += result.turns;
  if (result.turns >= 500) capped += 1;
  if (result.winner === 'A') winsA += 1;

  const [hasA, hasB] = [owned(a), owned(b)];
  for (const id of hasA) if (!hasB.has(id)) record(id, result.winner === 'A');
  for (const id of hasB) if (!hasA.has(id)) record(id, result.winner === 'B');
}

const tope1v1 = (capped / FIGHTS) * 100;
const ladoA1v1 = (winsA / FIGHTS) * 100;
console.log(
  `\n${FIGHTS} combates, ${FIXED_LEVEL === undefined ? `niveles 1-${MAX_LEVEL}` : `nivel ${FIXED_LEVEL}`}\n`,
);
console.log(`turnos medios      ${(totalTurns / FIGHTS).toFixed(1)}`);
console.log(
  `tope de 500 turnos ${porcentaje(tope1v1)}${tope1v1 > TOPE_MAXIMO ? '  <-- demasiados' : ''}`,
);
console.log(
  `victorias lado A   ${porcentaje(ladoA1v1)}${marca(ladoA1v1, BANDA_LADO_A)}  (sesgo de iniciativa)`,
);
if (tope1v1 > TOPE_MAXIMO) errores.push(`1v1 al tope de turnos = ${porcentaje(tope1v1)}`);
juzgarLadoA('1v1', ladoA1v1, FIGHTS, false);

console.log('\nQuien lo tiene contra quien no (SESGADA, no cuenta para el veredicto):\n');
const rows = [...tallies.entries()]
  .map(([id, t]) => ({ id, rate: (t.wins / t.fights) * 100, fights: t.fights }))
  .sort((x, y) => y.rate - x.rate);
for (const row of rows) {
  console.log(
    `  ${nombre(row.id).padEnd(28)}${porcentaje(row.rate).padStart(6)}  (n=${row.fights})`,
  );
}

// --- 2. Sensacion (combate.md §3): avisos ---

function tablaDeSensacion(conBichos: boolean): void {
  console.log(
    `\nSensacion, cada nivel contra su mismo nivel, ${conBichos ? 'con' : 'sin'} bichos:\n`,
  );
  console.log(
    `  ${''.padEnd(28)}${NIVELES_SENSACION.map((n) => `niv ${n}`.padStart(8)).join('')}   objetivo`,
  );
  const sensaciones = NIVELES_SENSACION.map((nivel) => medir(2000 * POR, nivel, conBichos));
  for (const [k, m] of (sensaciones[0] ?? []).entries()) {
    const celdas = NIVELES_SENSACION.map((nivel, j) => {
      const medida = sensaciones[j]?.[k];
      if (medida === undefined) return '-'.padStart(8);
      const dentro = medida.valor >= medida.min && medida.valor <= medida.max;
      // Los objetivos son de la pelea sin bichos: con ellos solo se informa.
      if (!dentro && !conBichos)
        avisos.push(
          `sensacion nivel ${nivel}: ${medida.nombre} = ${medida.valor.toFixed(1)}${medida.unidad}, fuera de [${medida.min}, ${medida.max}]`,
        );
      return `${medida.valor.toFixed(1)}${dentro ? ' ' : '*'}`.padStart(8);
    });
    // Un objetivo que cambia con el nivel (las acciones) se lista entero, sin repetir tramos.
    const objetivos = [
      ...new Set(
        NIVELES_SENSACION.map((_, j) => {
          const medida = sensaciones[j]?.[k];
          return medida === undefined ? '' : `[${medida.min}, ${medida.max}]`;
        }),
      ),
    ].filter((o) => o !== '');
    console.log(`  ${m.nombre.padEnd(28)}${celdas.join('')}   ${objetivos.join(' ')}${m.unidad}`);
  }
  console.log('\n  * fuera del objetivo');
}
tablaDeSensacion(false);
tablaDeSensacion(true);

// --- 2b. Salidas de nivel 1: lo que toca al crear (avisos) ---

const salidas = salidasNivel1(30_000 * POR);
console.log('\nSalidas de nivel 1, peleones nuevos contra peleones nuevos (50% = justo):\n');
for (const [id, fila] of [...salidas.manas].sort(
  (x, y) => y[1].gana / y[1].con - x[1].gana / x[1].con,
)) {
  const tasa = (fila.gana / fila.con) * 100;
  console.log(
    `  ${nombre(id).padEnd(28)}${porcentaje(tasa).padStart(6)}  (n=${fila.con})${marca(tasa, BANDA_SALIDA)}`,
  );
  if (fuera(tasa, BANDA_SALIDA))
    avisos.push(`salida con ${nombre(id).trim()} = ${porcentaje(tasa)}`);
}
console.log('');
const tasasAltas = [...salidas.altas].map(
  ([stat, fila]) => [stat, (fila.gana / fila.con) * 100] as const,
);
for (const [stat, tasa] of tasasAltas) {
  const fila = salidas.altas.get(stat);
  console.log(
    `  ${`${stat} 5 o mas`.padEnd(28)}${porcentaje(tasa).padStart(6)}  (n=${fila?.con ?? 0})${marca(tasa, BANDA_SALIDA)}`,
  );
  if (fuera(tasa, BANDA_SALIDA)) avisos.push(`salida con ${stat} 5 o mas = ${porcentaje(tasa)}`);
}
const valoresAltas = tasasAltas.map(([, t]) => t);
const distancia = Math.max(...valoresAltas) - Math.min(...valoresAltas);
console.log(
  `  distancia entre la mejor y la peor: ${distancia.toFixed(1)} puntos (maximo ${DISTANCIA_MAXIMA_ALTAS})`,
);
if (distancia > DISTANCIA_MAXIMA_ALTAS)
  avisos.push(`salida: ${distancia.toFixed(1)} puntos entre la mejor y la peor estadistica alta`);

// --- 3. Categorias de arma cara a cara (combate.md §6): cuenta ---

type Filas = ReturnType<typeof porCategoria>;
const tasaDe = (filas: Filas, cat: string): number => {
  const fila = filas.get(cat);
  return fila === undefined ? Number.NaN : (fila.gana / fila.con) * 100;
};
const NIVELES_TODA_CATEGORIA = [1, ...NIVELES_CATEGORIA];
const categorias = NIVELES_TODA_CATEGORIA.map((nivel) => {
  const filas = porCategoria(4000 * POR, nivel);
  // Cerca del borde se repiten todas juntas: salen de los mismos combates.
  const cerca = [...filas.keys()].filter((cat) => dudosa(tasaDe(filas, cat), BANDA_CATEGORIA));
  if (cerca.length === 0) return filas;
  const otra = porCategoria(COMBATES_REPETICION, nivel, 0x7ca7);
  for (const cat of cerca) {
    const [una, dos] = [filas.get(cat), otra.get(cat)];
    if (una === undefined || dos === undefined) continue;
    const suma = { con: una.con + dos.con, gana: una.gana + dos.gana };
    repetidasCategoria.push(
      `${cat}, nivel ${nivel} = ${porcentaje(tasaDe(filas, cat))}; repetida, ${porcentaje(tasaDe(otra, cat))}; media ${porcentaje((suma.gana / suma.con) * 100)}`,
    );
    filas.set(cat, suma);
  }
  return filas;
});
console.log('\nCategorias de arma, ambos con una sola arma (cuenta el nivel 1):\n');
console.log(
  `  ${''.padEnd(14)}${NIVELES_TODA_CATEGORIA.map((n) => `niv ${n}`.padStart(8)).join('')}`,
);
for (const cat of categorias[0]?.keys() ?? []) {
  const tasas = categorias.map((filas) => tasaDe(filas, cat));
  const celdas = tasas.map((t) => `${porcentaje(t)}${fuera(t, BANDA_CATEGORIA) ? '*' : ' '}`);
  console.log(`  ${cat.padEnd(14)}${celdas.map((c) => c.padStart(8)).join('')}`);
  NIVELES_TODA_CATEGORIA.forEach((nivel, k) => {
    const tasa = tasas[k] ?? Number.NaN;
    if (!fuera(tasa, BANDA_CATEGORIA)) return;
    const texto = `categoria ${cat}, nivel ${nivel} = ${porcentaje(tasa)}`;
    (nivel === 1 ? errores : avisos).push(texto);
  });
}
console.log(`\n  * fuera de [${BANDA_CATEGORIA[0]}, ${BANDA_CATEGORIA[1]}]`);
for (const r of repetidasCategoria) console.log(`  repetida: ${r}`);

// --- 3b. Rivales de otro nivel (informa) ---

console.log('\nVictorias segun los niveles que saca el rival:\n');
const DIFERENCIAS = Array.from(
  { length: NIVELES_ABAJO + NIVELES_ARRIBA + 1 },
  (_, k) => k - NIVELES_ABAJO,
);
console.log(
  `  ${'nivel'.padEnd(8)}${DIFERENCIAS.map((d) => (d > 0 ? `+${d}` : String(d)).padStart(8)).join('')}`,
);
for (const nivel of NIVELES_DIFERENCIA) {
  const tasas = DIFERENCIAS.map((d) => porDiferencia(3000 * POR, nivel, d));
  console.log(
    `  ${String(nivel).padEnd(8)}${tasas.map((t) => porcentaje(t).padStart(8)).join('')}`,
  );
}

// --- 4. Elegir esto o 3 puntos: contra el clon (cuenta) y contra el campo (informa) ---

const cabecera = `  ${''.padEnd(28)}${NIVELES_ELECCION.map((n) => `niv ${n}`.padStart(8)).join('')}`;

const contraClon = NIVELES_ELECCION.map((n) => frenteAPuntos(COMBATES_ELECCION, n));
console.log('\nElegir esto frente a 3 puntos, contra el clon con los puntos (50% = justo):\n');
console.log(cabecera);
for (const id of contraClon[0]?.keys() ?? []) {
  const tasas = contraClon.map((t) => t.get(id) ?? Number.NaN);
  const malas = NIVELES_ELECCION.filter((_, k) => fuera(tasas[k] ?? Number.NaN, BANDA_ELECCION));
  const nota =
    malas.length > 0 ? `  <-- fuera de [${BANDA_ELECCION[0]}, ${BANDA_ELECCION[1]}]` : '';
  console.log(
    `  ${nombre(id).padEnd(28)}${tasas.map((t) => porcentaje(t).padStart(8)).join('')}${nota}`,
  );
  NIVELES_ELECCION.forEach((n, k) => {
    const tasa = tasas[k] ?? Number.NaN;
    const texto = `${nombre(id).trim()} frente a 3 puntos, nivel ${n} = ${porcentaje(tasa)}`;
    if (!dudosa(tasa)) {
      if (fuera(tasa, BANDA_ELECCION)) errores.push(texto);
      return;
    }
    const otra = frenteAPuntos(COMBATES_REPETICION, n, 0x7ab, [id]).get(id) ?? Number.NaN;
    const media =
      (tasa * COMBATES_ELECCION + otra * COMBATES_REPETICION) /
      (COMBATES_ELECCION + COMBATES_REPETICION);
    const linea = `${texto}; repetida, ${porcentaje(otra)}; media ${porcentaje(media)}`;
    if (fuera(media, BANDA_ELECCION)) errores.push(linea);
    repetidas.push(`${linea}: ${fuera(media, BANDA_ELECCION) ? 'FUERA' : 'dentro'}`);
  });
}
if (repetidas.length > 0) {
  console.log(
    `\n  A menos de ${ZONA_DUDOSA} puntos del borde, repetidas con ${COMBATES_REPETICION} combates (cuenta la media):`,
  );
  for (const r of repetidas) console.log(`    ${r}`);
}

// La misma eleccion con peleones que crecieron de otra manera: si el veredicto cambia,
// es que depende de suponer que se elige a cara o cruz.
console.log('\nLa misma eleccion segun cada cuanto se eligio el elemento al crecer (informa):\n');
const columnas = POBLACIONES.flatMap((p) => NIVELES_POBLACION.map((nivel) => ({ p, nivel })));
const porPoblacion = columnas.map(({ p, nivel }) =>
  frenteAPuntos(1500 * POR, nivel, 0xb0b, undefined, p),
);
console.log(
  `  ${''.padEnd(28)}${columnas.map(({ p, nivel }) => `${p}% n${nivel}`.padStart(9)).join('')}`,
);
for (const id of contraClon[0]?.keys() ?? []) {
  const celdas = columnas.map(({ p, nivel }, k) => {
    let tasa = porPoblacion[k]?.get(id) ?? Number.NaN;
    // La muestra es chica: lo que sale fuera, o casi, se repite antes de avisar.
    if (fuera(tasa, BANDA_ELECCION) || dudosa(tasa))
      tasa = frenteAPuntos(COMBATES_REPETICION, nivel, 0x7ab, [id], p).get(id) ?? Number.NaN;
    const mal = fuera(tasa, BANDA_ELECCION);
    if (mal)
      avisos.push(
        `${nombre(id).trim()} frente a 3 puntos, nivel ${nivel}, eligiendo elemento el ${p}% = ${porcentaje(tasa)}`,
      );
    return `${porcentaje(tasa)}${mal ? '*' : ' '}`.padStart(9);
  });
  console.log(`  ${nombre(id).padEnd(28)}${celdas.join('')}`);
}

const enCampo = NIVELES_ELECCION.map((n) => frenteAPuntosEnCampo(1500 * POR, n));
console.log(
  '\nLo mismo contra el campo: puntos de victoria frente a los 3 puntos, mismo rival (0 = justo):\n',
);
console.log(cabecera);
for (const id of enCampo[0]?.keys() ?? []) {
  const difs = enCampo.map((t) => t.get(id) ?? Number.NaN);
  console.log(`  ${nombre(id).padEnd(28)}${difs.map((d) => puntos(d).padStart(8)).join('')}`);
}

// --- 4b. Repetir siempre la misma eleccion (avisos) ---

console.log('\nSubir siempre con el mismo plan, contra quien elige al azar (50% = da lo mismo):\n');
console.log(`  ${''.padEnd(28)}${NIVELES_ESTRATEGIA.map((n) => `niv ${n}`.padStart(8)).join('')}`);
const estrategias = NIVELES_ESTRATEGIA.map((n) => porEstrategia(2000 * POR, n));
for (const plan of estrategias[0]?.keys() ?? []) {
  const celdas = NIVELES_ESTRATEGIA.map((nivel, k) => {
    const tasa = estrategias[k]?.get(plan) ?? Number.NaN;
    const mal = fuera(tasa, BANDA_ESTRATEGIA);
    if (mal) avisos.push(`estrategia «${plan}», nivel ${nivel} = ${porcentaje(tasa)}`);
    return `${porcentaje(tasa)}${mal ? '*' : ' '}`.padStart(8);
  });
  console.log(`  ${plan.padEnd(28)}${celdas.join('')}`);
}
console.log(`\n  * fuera de [${BANDA_ESTRATEGIA[0]}, ${BANDA_ESTRATEGIA[1]}]`);

// --- 4c. Rotar de arma, con dos o mas (avisos) ---

console.log('\nRotar de arma, contra el mismo peleon que no la suelta (50% = da lo mismo):\n');
console.log(
  `  ${'nivel'.padEnd(8)}${['a veces', 'mucho', 'una sola'].map((t) => t.padStart(10)).join('')}`,
);
for (const nivel of NIVELES_ROTACION) {
  const { aveces, mucho, unaSola } = medirRotacion(4000 * POR, nivel);
  console.log(
    `  ${String(nivel).padEnd(8)}${[aveces, mucho, unaSola].map((t) => porcentaje(t).padStart(10)).join('')}`,
  );
  if (fuera(aveces, BANDA_A_VECES))
    avisos.push(`rotar a veces, nivel ${nivel} = ${porcentaje(aveces)}`);
  if (fuera(mucho, BANDA_MUCHO)) avisos.push(`rotar mucho, nivel ${nivel} = ${porcentaje(mucho)}`);
}
console.log('\n  una sola: peleas en las que quien rota a veces ataca con una sola arma');

// --- 5. Lo que valen tres puntos de cada estadistica (informa) ---

console.log('\nTres puntos mas de cada estadistica, contra el campo (puntos de victoria):\n');
console.log(
  `  ${'nivel'.padEnd(8)}${STATS.map((s) => s.padStart(11)).join('')}   agilidad/aguante`,
);
for (const nivel of NIVELES_PUNTO) {
  const valor = valorDeTresPuntos(2000 * POR, nivel);
  const ratio = (valor.get('agility') ?? 0) / (valor.get('endurance') ?? Number.NaN);
  console.log(
    `  ${String(nivel).padEnd(8)}${STATS.map((s) => puntos(valor.get(s) ?? Number.NaN).padStart(11)).join('')}${ratio.toFixed(2).padStart(19)}`,
  );
}

// --- 6. 2v2: el lado A no debe tener ventaja y el tope de turnos debe sobrar (cuenta) ---

const FIGHTS_2V2 = Math.min(FIGHTS, 4000 * POR);
let turnos2v2 = 0;
let tope2v2 = 0;
let ganaA2v2 = 0;
for (let i = 0; i < FIGHTS_2V2; i++) {
  // Nivel 3 en adelante, el minimo para entrar al 2v2.
  const level = FIXED_LEVEL ?? randInt(rng, 3, MAX_LEVEL);
  const uno = (n: string): Brute => growTo(createBrute(`bal2-${i}-${n}`), level, rng);
  const result = simulateTeams(
    [uno('a0'), uno('a1')],
    [uno('b0'), uno('b1')],
    randInt(rng, 0, 2 ** 30),
  );
  turnos2v2 += result.turns;
  if (result.turns >= 500) tope2v2 += 1;
  if (result.winner === 'A') ganaA2v2 += 1;
}
const tasaA2v2 = (ganaA2v2 / FIGHTS_2V2) * 100;
const topePct2v2 = (tope2v2 / FIGHTS_2V2) * 100;
console.log(`\n2v2, ${FIGHTS_2V2} combates:\n`);
console.log(`  turnos medios      ${(turnos2v2 / FIGHTS_2V2).toFixed(1)}`);
console.log(
  `  tope de 500 turnos ${porcentaje(topePct2v2)}${topePct2v2 > TOPE_MAXIMO ? '  <-- demasiados' : ''}`,
);
console.log(`  victorias lado A   ${porcentaje(tasaA2v2)}${marca(tasaA2v2, BANDA_LADO_A)}`);
if (topePct2v2 > TOPE_MAXIMO) errores.push(`2v2 al tope de turnos = ${porcentaje(topePct2v2)}`);
juzgarLadoA('2v2', tasaA2v2, FIGHTS_2V2, true);

console.log('\n  Sensacion del 2v2, con sus bichos (informa):\n');
console.log(
  `  ${'nivel'.padEnd(8)}${['acciones', 'impactos', 'con combo', 'no conecta'].map((t) => t.padStart(12)).join('')}`,
);
for (const nivel of NIVELES_2V2) {
  const m = medirEquipos(1000 * POR, nivel);
  console.log(
    `  ${String(nivel).padEnd(8)}${[m.acciones.toFixed(1), m.impactos.toFixed(1), porcentaje(m.combo), porcentaje(m.fallos)].map((t) => t.padStart(12)).join('')}`,
  );
}

// --- Veredicto ---

if (avisos.length > 0) {
  console.log(`\nAvisos (${avisos.length}), no rompen el balance:`);
  for (const a of avisos) console.log(`  - ${a}`);
}
if (errores.length > 0) {
  console.log(`\nFALLA (${errores.length}):`);
  for (const e of errores) console.log(`  - ${e}`);
  console.log('');
} else {
  console.log('\nOK: elecciones, categorias, tope de turnos y lado A dentro de rango.\n');
}
process.exit(errores.length === 0 ? 0 : 1);
