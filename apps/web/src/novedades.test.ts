import { describe, expect, it } from 'vitest';
import {
  NOVEDADES,
  aMarkdown,
  formatearFecha,
  novedadesSinVer,
  puntosDe,
  type Novedad,
} from './novedades.js';
import {
  ULTIMA_NOVEDAD,
  estrenarVista,
  hayNovedad,
  leerVista,
  marcarVista,
} from './novedadesVista.js';

function memoria() {
  const datos = new Map<string, string>();
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
  };
}

const roto = {
  getItem: (): string | null => {
    throw new Error('bloqueado');
  },
  setItem: (): void => {
    throw new Error('bloqueado');
  },
};

describe('novedades', () => {
  it('las entradas tienen fecha ISO unica, van de la mas nueva a la mas vieja y no estan vacias', () => {
    expect(NOVEDADES.length).toBeGreaterThan(0);
    for (const [i, n] of NOVEDADES.entries()) {
      expect(n.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(puntosDe(n).length).toBeGreaterThan(0);
      for (const p of puntosDe(n)) expect(p.texto.trim()).not.toBe('');
      const anterior = NOVEDADES[i - 1];
      if (anterior !== undefined) expect(n.fecha < anterior.fecha).toBe(true);
    }
  });

  it('ULTIMA_NOVEDAD es la fecha de la primera entrada', () => {
    expect(ULTIMA_NOVEDAD).toBe(NOVEDADES[0]?.fecha);
  });

  it('ninguna categoria esta vacia ni repite titulo en su entrada', () => {
    for (const n of NOVEDADES) {
      const titulos = (n.categorias ?? []).map((c) => c.titulo);
      expect(new Set(titulos).size).toBe(titulos.length);
      for (const c of n.categorias ?? []) expect(c.puntos.length).toBeGreaterThan(0);
    }
  });

  it('tras el sujeto en negrita, el texto sigue en minuscula', () => {
    for (const p of NOVEDADES.flatMap(puntosDe)) {
      if (p.sujeto === undefined) continue;
      const primera = p.texto.charAt(0);
      expect(primera, p.texto).toBe(primera.toLowerCase());
    }
  });

  it('la fecha se escribe en espanol sin correrse de dia', () => {
    expect(formatearFecha('2026-11-28')).toBe('28 de noviembre de 2026');
    expect(formatearFecha('2027-01-01')).toBe('1 de enero de 2027');
  });

  it('hay novedad mientras no se haya visto la ultima entrada', () => {
    expect(hayNovedad(null)).toBe(false);
    expect(hayNovedad('basura')).toBe(true);
    expect(hayNovedad('2000-01-01')).toBe(true);
    expect(hayNovedad(NOVEDADES[0]?.fecha ?? '')).toBe(false);
  });

  it('marcar la vista la guarda y leerla la devuelve', () => {
    const m = memoria();
    expect(leerVista(m)).toBeNull();
    marcarVista(m);
    expect(leerVista(m)).toBe(NOVEDADES[0]?.fecha);
  });

  it('estrenar la vista solo la guarda en la primera visita', () => {
    const m = memoria();
    estrenarVista(m);
    expect(leerVista(m)).toBe(NOVEDADES[0]?.fecha);
    m.setItem('camorra:novedades-vista', '2000-01-01');
    estrenarVista(m);
    expect(leerVista(m)).toBe('2000-01-01');
  });

  it('sin almacen, o con uno que lanza, no se rompe nada', () => {
    expect(leerVista(roto)).toBeNull();
    expect(() => marcarVista(roto)).not.toThrow();
    expect(leerVista(null)).toBeNull();
    expect(() => marcarVista(null)).not.toThrow();
  });

  it('aMarkdown da la entrada lista para un release de GitHub', () => {
    expect(
      aMarkdown({
        fecha: '2026-11-28',
        puntos: [
          { tipo: 'nuevo', texto: 'A.' },
          { tipo: 'arreglo', texto: 'B.' },
        ],
      }),
    ).toBe('## 28 de noviembre de 2026\n\n- **Nuevo:** A.\n- **Arreglo:** B.\n');
  });

  it('aMarkdown pone el titulo, cada categoria un nivel por debajo y el cierre al final', () => {
    expect(
      aMarkdown({
        fecha: '2026-12-07',
        titulo: 'Cambio de motor',
        categorias: [
          { titulo: 'Armas', puntos: [{ tipo: 'cambio', sujeto: 'Hachuela', texto: 'pega 11.' }] },
          { titulo: 'Bichos', puntos: [{ tipo: 'nuevo', texto: 'B.' }] },
        ],
        cierre: 'Los combates anteriores no cambian.',
      }),
    ).toBe(
      [
        '## 7 de diciembre de 2026',
        '### Cambio de motor',
        '#### Armas',
        '- **Cambio:** _Hachuela:_ pega 11.',
        '#### Bichos',
        '- **Nuevo:** B.',
        'Los combates anteriores no cambian.',
      ].join('\n\n') + '\n',
    );
  });
});

describe('novedades sin ver', () => {
  const N = (fecha: string): Novedad => ({ fecha, puntos: [{ tipo: 'nuevo', texto: 'x' }] });
  const todas = ['2026-12-05', '2026-12-04', '2026-12-03', '2026-12-02', '2026-12-01'].map(N);

  it('primera visita: nada', () => {
    expect(novedadesSinVer(null, todas)).toEqual({ entradas: [], hayMas: false });
  });

  it('vista al dia: nada', () => {
    expect(novedadesSinVer('2026-12-05', todas)).toEqual({ entradas: [], hayMas: false });
  });

  it('vuelve tras dos entradas: esas dos', () => {
    expect(novedadesSinVer('2026-12-03', todas)).toEqual({
      entradas: todas.slice(0, 2),
      hayMas: false,
    });
  });

  it('vuelve tras mucho: tres y hayMas', () => {
    expect(novedadesSinVer('2026-11-01', todas)).toEqual({
      entradas: todas.slice(0, 3),
      hayMas: true,
    });
  });
});
