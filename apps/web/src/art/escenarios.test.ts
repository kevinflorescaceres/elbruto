import { describe as group, expect, it } from 'vitest';
import { enElSitio, ESCENARIOS, escenarioDe, HORIZONTE } from './escenarios.js';
import { ENCUADRE, SIZE } from '../escala.js';

/** Caja que ocupa una ruta, leyendo sus numeros por pares x,y. */
function caja(d: string): { x1: number; x2: number; y1: number; y2: number } {
  const nums = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const xs = nums.filter((_, i) => i % 2 === 0);
  const ys = nums.filter((_, i) => i % 2 === 1);
  return { x1: Math.min(...xs), x2: Math.max(...xs), y1: Math.min(...ys), y2: Math.max(...ys) };
}

/**
 * Donde se plantan los peleones: 540 y 900, con medio cuerpo a cada lado. A
 * ESCALA_ACTOR 1.75 el rig mide unos 91 px de ancho y 224 de alto, con los pies
 * en 357: la cabeza llega a y = 133.
 */
const COLUMNAS = [
  { x1: 494, x2: 586 },
  { x1: 854, x2: 946 },
];

/** Arriba del todo de un peleon. Por encima de esto el decorado no le tapa. */
const CORONILLA = 133;
/** Donde pisan. */
const PIES = 357;

group('escenarios', () => {
  it('todos tienen piezas y ninguna ruta sale rota', () => {
    expect(ESCENARIOS.length).toBeGreaterThan(0);
    for (const esc of ESCENARIOS) {
      expect(esc.piezas.length, esc.id).toBeGreaterThan(0);
      for (const pieza of esc.piezas) {
        expect(pieza.d, esc.id).not.toMatch(/NaN|undefined/);
        const c = caja(pieza.d);
        for (const v of [c.x1, c.x2, c.y1, c.y2]) expect(Number.isFinite(v)).toBe(true);
      }
    }
  });

  it('ningun decorado pasa del tope de piezas', () => {
    // Cada pieza se parsea y se triangula al montar el combate, en el movil, antes
    // del primer fotograma. Luego no cuesta nada (va en la cache del fondo), pero
    // el montaje si: si un escenario nuevo necesita mas, que sea a sabiendas, con
    // `pnpm perf` delante. Hoy la plaza tiene 141 piezas y la bodega, 12.9 kB de rutas.
    for (const esc of ESCENARIOS) {
      expect(esc.piezas.length, esc.id).toBeLessThanOrEqual(160);
      const largo = esc.piezas.reduce((n, pieza) => n + pieza.d.length, 0);
      expect(largo, esc.id).toBeLessThanOrEqual(16_000);
    }
  });

  it('ningun objeto del decorado cruza por delante de un peleon', () => {
    // El fallo que hubo: un poste de la valla caia justo sobre una cara. Los
    // fondos de banda ancha (paredes, suelos) si pueden pasar por ahi.
    for (const esc of ESCENARIOS) {
      for (const pieza of esc.piezas) {
        const c = caja(pieza.d);
        const ancho = c.x2 - c.x1;
        const objeto = ancho < 200;
        // Lo que empieza en el suelo es suelo (vetas, losas): pasa bajo los pies.
        const alturaDelCuerpo = c.y2 > CORONILLA && c.y1 < HORIZONTE;
        if (!objeto || !alturaDelCuerpo) continue;

        for (const col of COLUMNAS) {
          const cruza = c.x1 < col.x2 && c.x2 > col.x1;
          if (cruza) {
            throw new Error(`${esc.id}: una pieza en x ${c.x1}-${c.x2} tapa al peleon`);
          }
        }
      }
    }
  });

  it('el suelo se distingue de lo que tiene detras', () => {
    // Antes la taberna era de un solo tono y no se veia donde pisaban.
    const luz = (hex: string): number => {
      const n = Number.parseInt(hex.slice(1), 16);
      return (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
    };

    for (const esc of ESCENARIOS) {
      // La banda ancha que empieza justo en el suelo, y la que la precede.
      const bandas = esc.piezas.filter((p) => {
        const c = caja(p.d);
        return c.x2 - c.x1 >= 200 && p.color !== 'none';
      });
      const suelo = bandas.find((p) => caja(p.d).y1 === HORIZONTE);
      const fondo = bandas.filter((p) => caja(p.d).y1 < HORIZONTE).at(-1);
      expect(suelo, `${esc.id}: no hay banda de suelo`).toBeDefined();
      expect(fondo, `${esc.id}: no hay banda de fondo`).toBeDefined();
      if (suelo === undefined || fondo === undefined) continue;

      const salto = Math.abs(luz(suelo.color) - luz(fondo.color));
      expect(salto, `${esc.id}: suelo y fondo casi del mismo tono`).toBeGreaterThan(24);
    }
  });

  it('el suelo sigue por debajo en la formacion delante, del mismo color', () => {
    for (const esc of ESCENARIOS) {
      const suelo = esc.piezas.find(
        (p) =>
          p.color !== 'none' && caja(p.d).y1 === HORIZONTE && caja(p.d).x2 - caja(p.d).x1 > 200,
      );
      const [mas, ...lineas] = esc.delante;
      expect(mas?.color, esc.id).toBe(suelo?.color);
      const c = caja(mas?.d ?? '');
      // Hasta el borde de abajo, con lo que puede moverlo el temblor.
      expect(c.y1, esc.id).toBeLessThanOrEqual(SIZE.height);
      expect(c.y2, esc.id).toBeGreaterThanOrEqual(ENCUADRE.delante.alto + 9);
      expect(lineas.length, esc.id).toBeGreaterThan(0);
      for (const l of lineas) expect(l.d, esc.id).not.toMatch(/NaN|undefined/);
    }
  });

  it('el escenario sale de la semilla y siempre es valido', () => {
    for (const seed of [0, 1, 7, 12345, 2 ** 30, -5, 999999999]) {
      const i = escenarioDe(seed);
      expect(Number.isInteger(i)).toBe(true);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(ESCENARIOS.length);
    }
    // Determinista: la repeticion de un combate no cambia de sitio.
    expect(escenarioDe(4242)).toBe(escenarioDe(4242));
  });

  it('todos salen con semillas consecutivas', () => {
    const vistos = new Set(ESCENARIOS.map((_, s) => escenarioDe(s)));
    expect(vistos.size).toBe(ESCENARIOS.length);
  });

  it('los cuatro de antes siguen en su sitio: media repeticion vieja no cambia', () => {
    expect(ESCENARIOS.slice(0, 4).map((e) => e.id)).toEqual([
      'taberna',
      'callejon',
      'corral',
      'puerto',
    ]);
  });

  it('cada sitio tiene nombre propio, emblema y se puede decir en una frase', () => {
    const nombres = new Set(ESCENARIOS.map((e) => e.nombre));
    expect(nombres.size).toBe(ESCENARIOS.length);
    for (const esc of ESCENARIOS) {
      expect(esc.emblema.length, esc.id).toBeGreaterThan(0);
      // El emblema cabe en su caja de 64.
      for (const pieza of esc.emblema) {
        const c = caja(pieza.d);
        expect(c.x1, esc.id).toBeGreaterThanOrEqual(0);
        expect(c.y1, esc.id).toBeGreaterThanOrEqual(0);
        expect(c.x2, esc.id).toBeLessThanOrEqual(64);
        expect(c.y2, esc.id).toBeLessThanOrEqual(64);
      }
      expect(enElSitio(esc)).toMatch(/^en (el|la) /);
    }
  });

  it('el suelo llega hasta los pies, con fondo de sobra por detras', () => {
    // La camara alzada: el fondo acaba bastante por encima de los pies.
    expect(PIES - HORIZONTE).toBeGreaterThan(60);
    expect(HORIZONTE).toBeGreaterThan(CORONILLA);
  });

  it('en la bodega, barricas y botellas se tocan sin montarse', () => {
    const bodega = ESCENARIOS.find((e) => e.id === 'bodega');
    expect(bodega).toBeDefined();
    if (bodega === undefined) return;
    for (const nombre of ['barrica', 'botella'] as const) {
      const puntos = bodega.piezas
        .filter((p) => p.nombre === nombre)
        .map((p) => {
          const c = caja(p.d);
          return {
            x: (c.x1 + c.x2) / 2,
            y: (c.y1 + c.y2) / 2,
            // Lo que ocupa de verdad: la ruta y medio trazo por cada lado.
            radio: (c.x2 - c.x1 + (p.trazo?.grosor ?? 0)) / 2,
          };
        });
      expect(puntos.length, nombre).toBeGreaterThan(2);
      for (const a of puntos) {
        // Lo que hay de tinta a tinta hasta cada una de las demas.
        const huecos = puntos
          .filter((b) => b !== a)
          .map((b) => Math.hypot(a.x - b.x, a.y - b.y) - a.radio - b.radio);
        // Ninguna se monta sobre otra, y cada una toca al menos a una.
        for (const hueco of huecos) expect(hueco, nombre).toBeGreaterThanOrEqual(-0.6);
        expect(Math.min(...huecos), nombre).toBeCloseTo(0, 0);
      }
    }
  });
});
