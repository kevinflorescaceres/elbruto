/** Las cuentas de /como-se-juega. Salen del motor: la pagina no puede decir otra cosa que el juego. */
import {
  cupoDeManas,
  GIGANTE_DESDE,
  NIVELES_ARRIBA,
  puntosDe,
  xpExtraRivalDelDia,
  xpPorPelea,
  type AtaqueDelDia,
  type Precio,
} from '@camorra/engine';

/** El peleon de los ejemplos. El nivel da igual para la tabla: solo cuenta la diferencia. */
export const NIVEL_EJEMPLO = 7;

const xp = (diferencia: number, gano: boolean) =>
  xpPorPelea(NIVEL_EJEMPLO, NIVEL_EJEMPLO + diferencia, gano);

/** Cuanta experiencia da cada rival, del mas debil al mas fuerte. */
export const EXPERIENCIA = [
  { rival: 'Un nivel menos que tú', diferencia: -1 },
  { rival: 'Tu mismo nivel', diferencia: 0 },
  { rival: 'Un nivel más', diferencia: 1 },
  { rival: `Un gigante (${GIGANTE_DESDE} o ${NIVELES_ARRIBA} más)`, diferencia: GIGANTE_DESDE },
].map((r) => ({ ...r, ganar: xp(r.diferencia, true), perder: xp(r.diferencia, false) }));

/** Cuantas manas puede llevar y desde que nivel. */
export const CUPOS_DE_MANAS = Array.from({ length: 100 }, (_, i) => i + 1)
  .filter((n) => n === 1 || cupoDeManas(n) !== cupoDeManas(n - 1))
  .map((desde) => ({ desde, cuantas: cupoDeManas(desde) }));

interface PeleaEjemplo {
  rival: string;
  diferencia: number;
  gano: boolean;
  gratis?: boolean;
  precio?: Precio;
  /** Por que no suma, si gano y no suma. */
  porque?: string;
}

/** Un dia entero: la gratis, las seis de siempre y una de un recluta. */
const DIA: readonly PeleaEjemplo[] = [
  { rival: 'tu rival del día', diferencia: 0, gano: false, gratis: true },
  { rival: 'Ramona', diferencia: 0, gano: true },
  { rival: 'Ramona', diferencia: 0, gano: true, porque: 'ya le habías ganado' },
  { rival: 'un gigante', diferencia: 2, gano: true, precio: 'primero' },
  { rival: 'Nicanor', diferencia: 1, gano: false },
  { rival: 'Eulalia', diferencia: -1, gano: true },
  { rival: 'Baltasar', diferencia: -1, gano: false },
  { rival: 'Casimiro', diferencia: 0, gano: true, porque: 'es la de tu recluta' },
];

const ataque = (p: PeleaEjemplo): AtaqueDelDia => ({
  peleon: 'yo',
  dueno: null,
  rival: p.rival,
  nivel: NIVEL_EJEMPLO,
  nivelRival: NIVEL_EJEMPLO + p.diferencia,
  nivelActual: NIVEL_EJEMPLO,
  gano: p.gano,
  gratis: p.gratis ?? false,
  precio: p.precio ?? null,
});

export const EJEMPLO = DIA.map((p, i) => ({
  ...p,
  xp: xp(p.diferencia, p.gano) + xpExtraRivalDelDia(p.gano, p.gratis ?? false),
  puntos: puntosDe(DIA.slice(0, i).map(ataque), ataque(p)),
}));

export const TOTAL = {
  xp: EJEMPLO.reduce((n, p) => n + p.xp, 0),
  puntos: EJEMPLO.reduce((n, p) => n + p.puntos, 0),
};
