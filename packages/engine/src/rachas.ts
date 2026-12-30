import { esGigante } from './emparejamiento.js';

/** A partir de cuantas victorias o derrotas seguidas se muestra la racha. */
export const RACHA_VISIBLE = 3;
/** Umbrales de los escalones de racha (1, 2 y 3). */
export const ESCALONES_RACHA = [3, 5, 10] as const;

export interface RachasPeleon {
  racha: number;
  mejorRacha: number;
  matagigantes: number;
  mejorMatagigantes: number;
  /** Defensas ganadas seguidas: atacar no la toca. */
  defensas: number;
}

export const RACHAS_INICIALES: RachasPeleon = {
  racha: 0,
  mejorRacha: 0,
  matagigantes: 0,
  mejorMatagigantes: 0,
  defensas: 0,
};

/** Positiva = victorias seguidas, negativa = derrotas seguidas. */
export function siguienteRacha(racha: number, gano: boolean): number {
  if (gano) return racha > 0 ? racha + 1 : 1;
  return racha < 0 ? racha - 1 : -1;
}

/** 0 por debajo de 3, luego 1, 2, 3 desde 3, 5 y 10. Las rachas negativas dan 0. */
export function escalonRacha(racha: number): 0 | 1 | 2 | 3 {
  if (racha >= ESCALONES_RACHA[2]) return 3;
  if (racha >= ESCALONES_RACHA[1]) return 2;
  if (racha >= ESCALONES_RACHA[0]) return 1;
  return 0;
}

export function rachaVisible(racha: number): boolean {
  return Math.abs(racha) >= RACHA_VISIBLE;
}

/** La racha de victorias que una derrota corto, si se veia; si no, null. */
export function rachaCortada(gano: boolean, rachaAntes: number): number | null {
  return !gano && rachaAntes >= RACHA_VISIBLE ? rachaAntes : null;
}

/** Ganarle a un gigante suma, perder contra uno reinicia, cualquier otro rival no cambia nada. */
export function siguienteMatagigantes(
  matagigantes: number,
  miNivel: number,
  nivelRival: number,
  gano: boolean,
): number {
  if (!esGigante(miNivel, nivelRival)) return matagigantes;
  return gano ? matagigantes + 1 : 0;
}

export interface PeleaRachas {
  a: RachasPeleon;
  b: RachasPeleon;
  nivelA: number;
  nivelB: number;
  rivalAB: number;
  rivalBA: number;
  ganoA: boolean;
}

function avanzar(
  r: RachasPeleon,
  miNivel: number,
  nivelRival: number,
  gano: boolean,
  defiende: boolean,
): RachasPeleon {
  const racha = siguienteRacha(r.racha, gano);
  const matagigantes = siguienteMatagigantes(r.matagigantes, miNivel, nivelRival, gano);
  return {
    racha,
    mejorRacha: Math.max(r.mejorRacha, racha),
    matagigantes,
    mejorMatagigantes: Math.max(r.mejorMatagigantes, matagigantes),
    defensas: !defiende ? r.defensas : gano ? r.defensas + 1 : 0,
  };
}

export function actualizarRachas(p: PeleaRachas): {
  a: RachasPeleon;
  b: RachasPeleon;
  rivalAB: number;
  rivalBA: number;
} {
  return {
    a: avanzar(p.a, p.nivelA, p.nivelB, p.ganoA, false),
    b: avanzar(p.b, p.nivelB, p.nivelA, !p.ganoA, true),
    rivalAB: siguienteRacha(p.rivalAB, p.ganoA),
    rivalBA: siguienteRacha(p.rivalBA, !p.ganoA),
  };
}

export interface PeleaHistorica {
  id: string;
  a: string;
  b: string;
  nivelA: number;
  nivelB: number;
  ganoA: boolean;
}

export interface AntesDePelea {
  racha: number;
  matagigantes: number;
}

/** Reproduce un historial ya ordenado por createdAt. */
export function reproducirRachas(peleas: readonly PeleaHistorica[]): {
  peleones: Map<string, RachasPeleon>;
  rivales: Map<string, number>;
  antes: Map<string, { a: AntesDePelea; b: AntesDePelea; rivalAB: number }>;
} {
  const peleones = new Map<string, RachasPeleon>();
  const rivales = new Map<string, number>();
  const antes = new Map<string, { a: AntesDePelea; b: AntesDePelea; rivalAB: number }>();

  for (const p of peleas) {
    const a = peleones.get(p.a) ?? RACHAS_INICIALES;
    const b = peleones.get(p.b) ?? RACHAS_INICIALES;
    const claveAB = `${p.a}|${p.b}`;
    const claveBA = `${p.b}|${p.a}`;
    const rivalAB = rivales.get(claveAB) ?? 0;
    const rivalBA = rivales.get(claveBA) ?? 0;

    antes.set(p.id, {
      a: { racha: a.racha, matagigantes: a.matagigantes },
      b: { racha: b.racha, matagigantes: b.matagigantes },
      rivalAB,
    });

    const r = actualizarRachas({
      a,
      b,
      nivelA: p.nivelA,
      nivelB: p.nivelB,
      rivalAB,
      rivalBA,
      ganoA: p.ganoA,
    });
    peleones.set(p.a, r.a);
    peleones.set(p.b, r.b);
    rivales.set(claveAB, r.rivalAB);
    rivales.set(claveBA, r.rivalBA);
  }

  return { peleones, rivales, antes };
}

// --- Dias seguidos peleando (de un guardian, no de un peleon) ---
// Los dias son "YYYY-MM-DD" del dia de juego; quien llama calcula hoy y ayer.

/** La racha tras pelear hoy: igual si ya peleo hoy, +1 si peleo ayer, 1 si no. */
export function siguientesDiasSeguidos(
  dias: number,
  ultimoDia: string | null,
  hoy: string,
  ayer: string,
): number {
  if (ultimoDia === hoy) return dias;
  if (ultimoDia === ayer) return dias + 1;
  return 1;
}

/** La racha que sigue viva: la de hoy o la de ayer, que aun se puede alargar. Si no, 0. */
export function diasSeguidosVivos(
  dias: number,
  ultimoDia: string | null,
  hoy: string,
  ayer: string,
): number {
  return ultimoDia === hoy || ultimoDia === ayer ? dias : 0;
}
