import { describe as group, expect, it } from 'vitest';
import {
  ARMA_CAMPEON,
  campoDeApariencia,
  createBrute,
  FISTS,
  getWeapon,
  PETS,
  WEAPONS as OFRECIDAS,
} from '@camorra/engine';
import { ESCENARIOS, escenarioDe } from './escenarios.js';
import {
  ATUENDOS,
  ANTEBRAZO_HASTA_PUNO,
  botaEspejada,
  brazoAtrasDelante,
  bordeDeBarbilla,
  cabezaPorCapas,
  capaDe,
  cajaFormas,
  cajaMascota,
  ESCALA_MASCOTA,
  formasArmaSuelta,
  formasMascota,
  EXPRESIONES,
  type Expresion,
  girar,
  GIROS,
  hombrosGirados,
  LARGO_BRAZO,
  lookFrom,
  MASCOTAS,
  montarCabeza,
  type NombrePieza,
  PALETA,
  profundidad,
  PUNO,
  puntosDe,
  RIG,
  RODILLA,
  scaleForTest,
  weaponShapes,
  Z_ORDER,
  type PartName,
  type Rasgos,
  type Shape,
} from './parts.js';
import {
  animacion,
  ANIMATIONS,
  COMBATE,
  REST,
  VICTORIAS,
  victoriaDe,
  seCogeADosManos,
  type AnimName,
  type Frame,
  type Pose,
} from './poses.js';

const WEAPONS = [...OFRECIDAS, ARMA_CAMPEON];
const PARTES = new Set<PartName>(RIG.map((p) => p.name));

// --- Para mirar el dibujo por lo que se ve, no por como esta escrito ---

type Punto = [number, number];

/** Las piezas con un nombre (`Shape.pieza`), en su orden de pintado. */
const piezas = (formas: readonly Shape[], nombre: NombrePieza): Shape[] =>
  formas.filter((f) => f.pieza === nombre);

/** Los puntos de una ruta; de un circulo (arcos relativos), los cuatro de sus cantos. */
const contorno = (d: string): Punto[] => {
  const arco = /^M (\S+) (\S+) a (\S+) (\S+) /.exec(d);
  if (arco === null) return puntosDe(d, 20);
  const [x, y, rx, ry] = arco.slice(1).map(Number) as [number, number, number, number];
  return [
    [x, y],
    [x + rx, y - ry],
    [x + 2 * rx, y],
    [x + rx, y + ry],
  ];
};

/** El centro de la caja de una forma. */
const centro = ({ d }: Shape): Punto => {
  const puntos = contorno(d);
  const medio = (ns: number[]) => (Math.min(...ns) + Math.max(...ns)) / 2;
  return [medio(puntos.map(([x]) => x)), medio(puntos.map(([, y]) => y))];
};

/** Lo que hay de un punto a una linea quebrada. */
const distancia = ([x, y]: Punto, linea: Punto[]): number => {
  let d = Infinity;
  for (let i = 0; i + 1 < linea.length; i++) {
    const [ax, ay] = linea[i]!;
    const [bx, by] = linea[i + 1]!;
    const l = (bx - ax) ** 2 + (by - ay) ** 2;
    const t =
      l === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l));
    d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  }
  return d;
};

const dentro = ([x, y]: Punto, poligono: Punto[]): boolean => {
  let c = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [xi, yi] = poligono[i]!;
    const [xj, yj] = poligono[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

/**
 * Que parte de unas lineas (0 a 1) cae sobre la tinta de otras formas: su
 * relleno o su trazo.
 */
const tapado = (lineas: Shape[], tinta: Shape[]): number => {
  const formas = tinta
    .filter((s) => !/a /.test(s.d))
    .map((s) => ({
      poligono: puntosDe(s.d),
      medio: s.stroke === false ? 0 : (s.trazo ?? 3) / 2,
      relleno: s.trazo === undefined,
    }));
  const puntos = lineas.flatMap((s) =>
    puntosDe(s.d, 20).flatMap((p, i, ps) => {
      const q = ps[i + 1];
      const tramo: Punto[] =
        q === undefined
          ? [p]
          : [0, 1, 2, 3, 4, 5].map((k) => [
              p[0] + ((q[0] - p[0]) * k) / 6,
              p[1] + ((q[1] - p[1]) * k) / 6,
            ]);
      return tramo.map((punto) => ({ punto, margen: (s.trazo ?? 3) / 4 }));
    }),
  );
  const bajo = puntos.filter(({ punto, margen }) =>
    formas.some(
      ({ poligono, medio, relleno }) =>
        (relleno && dentro(punto, poligono)) || distancia(punto, poligono) < medio + margen,
    ),
  );
  return bajo.length / puntos.length;
};

/** Lo mas que se puede tapar de una ceja: un roce en una punta no cuenta. */
const CEJA_TAPADA = 0.3;

group('rig', () => {
  it('cada parte cuelga de otra que existe, y solo la cadera de nada', () => {
    const vistas = new Set<PartName>();
    for (const part of RIG) {
      if (part.parent === null) expect(part.name).toBe('hips');
      else expect(vistas.has(part.parent)).toBe(true);
      expect(vistas.has(part.name)).toBe(false);
      vistas.add(part.name);
      expect(Number.isFinite(part.at[0])).toBe(true);
      expect(Number.isFinite(part.at[1])).toBe(true);
    }
  });

  it('el orden de pintado solo nombra partes del rig', () => {
    for (const name of Z_ORDER) expect(PARTES.has(name)).toBe(true);
  });
});

const esVictoria = (name: AnimName): boolean => (VICTORIAS as readonly string[]).includes(name);

group('animaciones', () => {
  const nombres = Object.keys(ANIMATIONS) as AnimName[];

  it('estan las que pide el plan: una por lo que pasa en un combate', () => {
    // Lo que no puede faltar. Las de mas (otra victoria, otro golpe) caben sin
    // tocar el test: las revisan los de abajo, que recorren `nombres`.
    expect(nombres).toEqual(
      expect.arrayContaining([
        'idle',
        'walk',
        'attackRapida',
        'attackPesada',
        'attackLarga',
        'attackArrojadiza',
        'hit',
        'evade',
        'block',
        'throw',
        'death',
        'victory',
      ]),
    );
  });

  it('los keyframes van de 0 a 1 sin retroceder y tocan partes reales', () => {
    for (const name of nombres) {
      const { frames } = ANIMATIONS[name];
      expect(frames.length).toBeGreaterThanOrEqual(2);
      expect(frames[0]?.t).toBe(0);
      expect(frames.at(-1)?.t).toBe(1);

      let previo = -1;
      for (const frame of frames) {
        expect(frame.t).toBeGreaterThan(previo);
        previo = frame.t;

        for (const [part, pose] of Object.entries(frame.parts)) {
          if (!PARTES.has(part as PartName))
            throw new Error(`${name} mueve ${part}, que no existe`);
          for (const value of [pose.rot, pose.x, pose.y]) {
            if (value === undefined) continue;
            expect(Number.isFinite(value)).toBe(true);
          }
          // Mas de una vuelta entera es siempre un error de signo o de unidades.
          if (pose.rot !== undefined) expect(Math.abs(pose.rot)).toBeLessThan(Math.PI);
        }
      }
    }
  });

  it('un ataque parado apunta a la guardia y rebota, y acaba en reposo', () => {
    for (const name of nombres) {
      const base = ANIMATIONS[name];
      const parado = animacion(name, { parada: true });
      if (base.contacto === undefined) {
        expect(parado).toBe(base);
        continue;
      }
      expect(parado.contacto).toBe(base.contacto);
      const i = base.frames.findIndex((f) => f.t === base.contacto);
      const pega = base.brazo ?? 'armFront';
      const brazo = (a: typeof base, j: number): number =>
        a.frames[j]?.parts[pega]?.rot ?? Number.NaN;
      // Mas abajo que el golpe que entra (positivo = hacia abajo y atras)...
      expect(brazo(parado, i)).toBeGreaterThan(brazo(base, i));
      // ...y despues del contacto vuelve hacia atras en vez de congelarse.
      expect(brazo(parado, i + 1)).toBeGreaterThan(brazo(parado, i));
      expect(parado.frames.at(-1)).toEqual(base.frames.at(-1));
    }
  });

  it('las que vuelven al reposo terminan donde empiezan', () => {
    // Death y victory acaban en pose final a proposito; el resto debe cerrar.
    for (const name of nombres) {
      if (name === 'death' || esVictoria(name)) continue;
      const { frames } = ANIMATIONS[name];
      const primero = frames[0]?.parts ?? {};
      const ultimo = frames.at(-1)?.parts ?? {};
      for (const [part, pose] of Object.entries(primero)) {
        expect(ultimo[part as PartName]?.rot ?? 0).toBeCloseTo(pose.rot ?? 0, 5);
      }
    }
  });

  it('un golpe encadenado arranca donde este, guarda el hit-stop y no baja la guardia', () => {
    for (const name of nombres) {
      const base = ANIMATIONS[name];
      if (base.contacto === undefined) continue;
      const seguido = animacion(name, { encadena: true });
      // Sin frame de partida: fijar los brazos a 0 los hacia saltar entre impactos.
      expect(seguido.frames[0]?.parts).toEqual({});
      // La carga no empieza en el contacto anterior, o se come su hit-stop.
      expect(seguido.frames[1]?.parts).toEqual({});
      expect(seguido.frames[1]?.t).toBeGreaterThan(0);
      // El contacto cae donde caia: la linea de tiempo estira con el.
      expect(seguido.contacto).toBe(base.contacto);
      expect(seguido.frames.find((f) => f.t === base.contacto)).toBeDefined();
      expect(seguido.frames.at(-1)).toEqual(base.frames.at(-1));
    }
  });

  it('cada combate celebra con una victoria, siempre la misma, y salen todas', () => {
    const vistas = new Map<string, number>();
    const conEscenario = new Set<string>();
    for (let seed = 0; seed < 400; seed++) {
      const v = victoriaDe(seed);
      expect(victoriaDe(seed)).toBe(v);
      vistas.set(v, (vistas.get(v) ?? 0) + 1);
      conEscenario.add(`${escenarioDe(seed)}:${v}`);
    }
    // Todas salen, y ninguna se lleva mas de la mitad.
    expect([...vistas.keys()].sort()).toEqual([...VICTORIAS].sort());
    for (const veces of vistas.values()) expect(veces).toBeLessThan(200);
    // No van pegadas al escenario, que tambien sale de la semilla.
    expect(conEscenario.size).toBeGreaterThan(ESCENARIOS.length);
  });

  it('tumbado, el brazo lejano va detras del torso, la bota de atras mira al cielo y su pierna tapa a la otra', () => {
    const final = ANIMATIONS.death.frames.reduce<Partial<Record<PartName, Pose>>>((acc, f) => {
      for (const [name, pose] of Object.entries(f.parts) as [PartName, Pose][]) {
        acc[name] = { ...acc[name], ...pose };
      }
      return acc;
    }, {});
    const tumbado = final.hips?.tumbado ?? 0;
    const giro = final.torso?.giro ?? 0;
    expect(capaDe('armFront', giro, tumbado)).toBeLessThan(profundidad('torso'));
    expect(capaDe('armBack', giro, tumbado)).toBeGreaterThan(profundidad('torso'));
    expect(botaEspejada('legBack', tumbado)).toBe(true);
    expect(botaEspejada('legFront', tumbado)).toBe(false);
    // La cara, sobre el torso (el menton no se esconde) y bajo el brazo cercano.
    expect(capaDe('head', giro, tumbado)).toBeGreaterThan(profundidad('torso'));
    expect(capaDe('head', giro, tumbado)).toBeLessThan(capaDe('armBack', giro, tumbado));
    // Las piernas juntas: la de abajo, la mas cercana, tapa a la de arriba.
    expect(capaDe('legBack', giro, tumbado)).toBeGreaterThan(capaDe('legFront', giro, tumbado));
    expect(capaDe('legBack', giro, tumbado)).toBeLessThan(profundidad('torso'));
    expect(capaDe('legBack')).toBeLessThan(capaDe('legFront'));
    // De pie, nada de esto: el arma del lejano se sigue viendo y cada bota a su lado.
    expect(capaDe('armFront', giro)).toBeGreaterThan(profundidad('torso'));
    expect(botaEspejada('legBack')).toBe(false);
  });

  it('entre golpe y golpe, en guardia de combate; la victoria, de frente; la muerte, de perfil', () => {
    const giroFinal = (frames: { parts: Frame['parts'] }[]) =>
      frames.reduce((g, f) => f.parts.torso?.giro ?? g, COMBATE.parts.torso?.giro ?? 0);
    for (const name of nombres) {
      const { frames } = ANIMATIONS[name];
      // Tumbado se ve de lado: de frente parecia visto desde arriba.
      if (name === 'death') {
        expect(giroFinal(frames), name).toBe(1);
        continue;
      }
      if (esVictoria(name)) {
        expect(giroFinal(frames), name).toBe(0);
        continue;
      }
      expect(giroFinal(frames), name).toBe(COMBATE.parts.torso?.giro);
      // Lo que el ultimo frame devuelve, lo devuelve a la guardia, no al reposo.
      for (const [part, pose] of Object.entries(frames.at(-1)?.parts ?? {}) as [PartName, Pose][]) {
        const guardia = COMBATE.parts[part];
        if (pose.rot !== undefined && guardia?.rot !== undefined) {
          expect(pose.rot, `${name} ${part}`).toBe(guardia.rot);
        }
      }
    }
  });

  it('en los ataques el brazo que no pega sube en guardia y vuelve a su sitio', () => {
    for (const name of nombres) {
      const base = ANIMATIONS[name];
      if (base.contacto === undefined) continue;
      const libre = base.brazo === 'armBack' ? 'armFront' : 'armBack';
      const i = base.frames.findIndex((f) => f.t === base.contacto);
      // En el contacto, levantado hacia delante (rot negativa), no colgando...
      expect(base.frames[i]?.parts[libre]?.rot ?? 0).toBeLessThan(0);
      // ...y al acabar, otra vez en la guardia de combate.
      expect(base.frames.at(-1)?.parts[libre]?.rot).toBe(COMBATE.parts[libre]?.rot);
      if (libre !== 'armBack') continue;
      // En guardia, por delante del pecho.
      expect(brazoAtrasDelante(base.frames[i]?.parts.torso?.giro ?? 0)).toBe(true);
    }
  });

  it('la capa de los brazos sale del giro del torso, como en un cuerpo que gira de verdad', () => {
    const torso = profundidad('torso');
    const cabeza = profundidad('head');
    // De frente (la ficha, el reposo, la caminata): los dos brazos por delante
    // del torso y por debajo de la cabeza. Con el de atras detras del torso, el
    // peleon parecia girado lejos del rival; con el del arma sobre la cabeza,
    // las cargas le tapaban la cara.
    expect(capaDe('armBack', 0)).toBeGreaterThan(torso);
    expect(capaDe('armFront', 0)).toBeGreaterThan(capaDe('armBack', 0));
    expect(capaDe('armFront', 0)).toBeLessThan(cabeza);
    // Girado al rival: el de atras se acerca y el del arma se aleja, pero sigue
    // sobre el torso para que el arma se lea, debajo del cercano.
    for (const giro of [0.5, 1]) {
      expect(capaDe('armBack', giro)).toBeGreaterThan(capaDe('armFront', giro));
      expect(capaDe('armFront', giro)).toBeGreaterThan(torso);
      // El cercano cruza el pecho por delante de la barba, que cuelga de la cabeza.
      expect(capaDe('armBack', giro)).toBeGreaterThan(cabeza);
    }
    // Enroscado hacia atras (cargando la tranca o el cruzado): el de atras se
    // aleja, detras del torso; el del arma, encima del torso pero nunca de la cara.
    expect(capaDe('armBack', -0.5)).toBeLessThan(torso);
    expect(capaDe('armFront', -0.5)).toBeGreaterThan(torso);
    expect(capaDe('armFront', -0.5)).toBeLessThan(cabeza);
    // La carga del cruzado (el frame de antes del contacto) se enrosca: por eso
    // su brazo va detras.
    const { frames, contacto } = ANIMATIONS.attackCruzado;
    const carga = frames[frames.findIndex((f) => f.t === contacto) - 1];
    expect(brazoAtrasDelante(carga?.parts.torso?.giro ?? 0)).toBe(false);
  });

  it('el remate pega mas alto y se queda clavado mas que un golpe encadenado', () => {
    for (const name of nombres) {
      const base = ANIMATIONS[name];
      if (base.contacto === undefined) continue;
      const pega = base.brazo ?? 'armFront';
      const seguido = animacion(name, { encadena: true });
      const remate = animacion(name, { encadena: true, remata: true });
      const i = seguido.frames.findIndex((f) => f.t === base.contacto);
      const j = remate.frames.findIndex((f) => f.t === base.contacto);
      expect(remate.frames[j]?.parts[pega]?.rot ?? 0).toBeLessThan(
        seguido.frames[i]?.parts[pega]?.rot ?? 0,
      );
      const sosten = (a: typeof base, k: number) => (a.frames[k + 1]?.t ?? 0) - base.contacto!;
      expect(sosten(remate, j)).toBeGreaterThan(sosten(seguido, i));
      // Sin encadenar no hay remate: es el final de un combo.
      expect(animacion(name, { remata: true })).toBe(base);
    }
  });

  it('las pesadas y largas se cogen a dos manos: el puno de atras cae en el mango', () => {
    const hombros = { delante: { x: 17, y: -25 }, atras: { x: -15, y: -25 } };
    const puno = (h: { x: number; y: number }, b: Pose | undefined, rotAntebrazo: number) => {
      const [cx, cy] = girar(0, LARGO_BRAZO, b?.rot ?? 0);
      const [px, py] = girar(0, ANTEBRAZO_HASTA_PUNO, (b?.rot ?? 0) + rotAntebrazo);
      return [h.x + (b?.x ?? 0) + cx + px, h.y + (b?.y ?? 0) + cy + py] as const;
    };
    for (const [name, arma] of [
      ['attackPesada', 'tranca'],
      ['attackLarga', 'chuzo'],
      ['attackLarga', 'vara'],
    ] as const) {
      for (const variante of [{}, { encadena: true }, { encadena: true, remata: true }]) {
        const anim = animacion(name, { ...variante, hombros, arma });
        let delante: Frame['parts'] = {};
        let atras: Frame['parts'] = {};
        for (const [k, frame] of anim.frames.entries()) {
          delante = { ...delante, ...frame.parts };
          atras = { ...atras, ...frame.parts };
          if (k === 0 || k === anim.frames.length - 1 || frame.parts.armBack === undefined)
            continue;
          // Con el torso girado, cada brazo sale de su hombro: los dos siguen
          // pegados al torso girado (el de atras da de si 4 como mucho). Girado
          // al rival, el de atras se acerca a quien mira y va por delante del
          // pecho; enroscado hacia atras (la carga de la pesada), por detras.
          // Adonde lleva el giro a cada hombro lo pone el pintado
          // (`colocarHombros`): la pose solo dice lo que da de si.
          const giro = atras.torso?.giro ?? 0;
          expect(giro).not.toBe(0);
          const corrido = hombrosGirados(hombros.delante.x, hombros.atras.x, giro);
          const enDelante = { ...hombros.delante, x: hombros.delante.x + corrido.delante };
          const enAtras = { ...hombros.atras, x: hombros.atras.x + corrido.atras };
          const [fx, fy] = puno(enDelante, delante.armFront, delante.forearmFront?.rot ?? 0);
          const [bx, by] = puno(enAtras, atras.armBack, atras.forearmBack?.rot ?? 0);
          // Un puno mas alla del otro sobre el mango, ni pegados ni sueltos.
          expect(Math.hypot(bx - fx, by - fy)).toBeGreaterThan(8);
          expect(Math.hypot(bx - fx, by - fy)).toBeLessThan(14);
          // Girado al rival, cada mano coge el mango por su lado: la de atras
          // mas cerca de la culata. Cogiendo al reves, los brazos se cruzaban.
          if (giro > 0) expect(bx).toBeLessThan(fx);
          expect(Math.abs(delante.armFront?.x ?? 0)).toBeLessThan(0.01);
          const juego = Math.hypot(atras.armBack?.x ?? 0, atras.armBack?.y ?? 0);
          expect(juego).toBeLessThanOrEqual(4.01);
          expect(enAtras.x + (atras.armBack?.x ?? 0)).toBeLessThan(
            enDelante.x + (delante.armFront?.x ?? 0),
          );
          expect(brazoAtrasDelante(giro)).toBe(giro > 0);
        }
        // Al volver, suelta el mango: cada brazo a su guardia y el torso en tres cuartos.
        expect(anim.frames.at(-1)?.parts.armBack).toEqual(COMBATE.parts.armBack);
        expect(anim.frames.at(-1)?.parts.armFront?.x).toBe(0);
        expect(anim.frames.at(-1)?.parts.torso?.giro).toBe(COMBATE.parts.torso?.giro);
      }
    }
    // Sin hombros (la ficha, las hojas viejas) se queda la guardia de siempre.
    expect(animacion('attackPesada')).toBe(ANIMATIONS.attackPesada);
  });

  it('el verduguillo y la banqueta van a una mano: el brazo libre no coge el mango', () => {
    const hombros = { delante: { x: 17, y: -25 }, atras: { x: -15, y: -25 } };
    expect(seCogeADosManos('verduguillo')).toBe(false);
    expect(seCogeADosManos('banqueta')).toBe(false);
    for (const [name, arma] of [
      ['attackLarga', 'verduguillo'],
      ['attackPesada', 'banqueta'],
    ] as const) {
      const anim = animacion(name, { hombros, arma });
      for (const frame of anim.frames) {
        // Ni la mano sube por el mango (agarraria la hoja) ni el brazo de atras
        // lo busca: sigue en su guardia, sin despegarse de su hombro (al que
        // corre el giro del torso lo lleva el pintado, `colocarHombros`).
        expect(frame.parts.forearmFront?.empuna ?? 0).toBe(0);
        expect(frame.parts.armBack?.x ?? 0).toBe(0);
      }
    }
  });

  it('la cabeza gira con el torso: la cara se corre y el cuello cae en el escote', () => {
    const puntos = (d: string) => {
      const n = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      return n.flatMap((x, j) => (j % 2 === 0 ? [{ x, y: n[j + 1]! }] : []));
    };
    const medio = (ps: { x: number }[]) => ps.reduce((s, p) => s + p.x, 0) / ps.length;
    // Todas las combinaciones de rasgos se pueden girar (la cara no lleva
    // rutas que el giro no sepa mover) y el giro 0 es la cabeza de siempre.
    for (const gender of [undefined, 'female'] as const) {
      for (let i = 0; i < 6; i++) {
        const rasgos: Rasgos = {
          head: i % 4,
          hair: i,
          beard: i,
          brow: i % 4,
          mouth: i,
          mark: i,
          gender,
        };
        for (const giro of GIROS)
          expect(() => cabezaPorCapas(rasgos, undefined, giro)).not.toThrow();
        expect(cabezaPorCapas(rasgos, undefined, 0)).toEqual(cabezaPorCapas(rasgos));
      }
    }
    const look = lookFrom(createBrute('Rufo').appearance, 'rufo');
    const yCuello = RIG.find((p) => p.name === 'head')!.at[1];
    for (const [i, giro] of GIROS.entries()) {
      const cabeza = look.cabezas[i]!;
      // La base del cuello, en el torso, cae en el centro de la abertura de la camisa.
      const cuello = puntos(cabeza.debajo[0]!.d).filter((p) => p.y === 0);
      const escote = look.torsos[i]!.find((f) => f.fill === 'piel')!;
      const arriba = puntos(escote.d).filter((p) => p.y <= yCuello);
      expect(medio(cuello), `giro ${giro}`).toBeCloseTo(medio(arriba), 0);
      // La nariz va hacia donde gira el torso.
      const nariz = medio(piezas(cabeza.debajo, 'nariz').flatMap((f) => puntos(f.d)));
      expect(Math.sign(Math.round(nariz)), `giro ${giro}`).toBe(Math.sign(giro));
    }
  });

  it('el antebrazo va por encima de su brazo, como en la ficha SVG', () => {
    // Fuera de Z_ORDER, el antebrazo caia a la altura del torso: debajo de la
    // manga, que se pinta a la del brazo dentro del mismo contenedor.
    expect(profundidad('forearmFront')).toBeGreaterThan(profundidad('armFront'));
    expect(profundidad('forearmBack')).toBeGreaterThan(profundidad('armBack'));
  });

  it('la amarra del parche no pasa por el ojo sano, gire o no la cabeza', () => {
    for (const gender of [undefined, 'female'] as const) {
      for (const giro of GIROS) {
        const cabeza = cabezaPorCapas(
          { head: 0, hair: 0, beard: 0, brow: 0, mouth: 0, mark: 4, gender },
          undefined,
          giro,
        );
        // El ojo sano es el que queda mas lejos del parche.
        const [parche] = piezas(cabeza.encima, 'parche');
        const delParche = (f: Shape) => distancia(centro(f), [centro(parche!), centro(parche!)]);
        const [sano] = piezas(cabeza.caras.neutral, 'pupila').sort(
          (a, b) => delParche(b) - delParche(a),
        );
        const radio = centro(sano!)[1] - Math.min(...contorno(sano!.d).map(([, y]) => y));
        const amarras = piezas(cabeza.encima, 'amarra');
        expect(amarras.length).toBeGreaterThan(0);
        for (const amarra of amarras) {
          // Cada tramo suelto por su lado: entre uno y otro no hay tinta.
          for (const tramo of amarra.d.split('M').filter((t) => t.trim() !== '')) {
            // Con la mitad de su trazo y un pelo de aire.
            expect(distancia(centro(sano!), puntosDe(`M${tramo}`)), `giro ${giro}`).toBeGreaterThan(
              radio + (amarra.trazo ?? 3) / 2 + 1,
            );
          }
        }
      }
    }
  });

  it('la canilla cuelga de la rodilla que dibuja la pierna', () => {
    const at = (name: PartName) => RIG.find((p) => p.name === name)?.at;
    expect(at('shinBack')).toEqual([...RODILLA.izq]);
    expect(at('shinFront')).toEqual([...RODILLA.der]);
  });

  it('el reposo define todas las partes', () => {
    for (const part of PARTES) expect(REST.parts[part]).toBeDefined();
  });
});

group('apariencia', () => {
  it('dos nombres distintos dan peleones visiblemente distintos', () => {
    const nombres = [
      'Chirlo de la Cava',
      'Huaso del Arrabal',
      'Pelon el Jaque',
      'Bravo de Poniente',
    ];
    const firmas = nombres.map((n) => {
      const b = createBrute(n);
      const look = lookFrom(b.appearance, b.slug);
      return JSON.stringify([look.parts.torso, look.parts.head, look.colors]);
    });
    expect(new Set(firmas).size).toBe(nombres.length);
  });

  it('el mismo nombre da siempre el mismo peleon', () => {
    const uno = createBrute('Chirlo de la Cava');
    const a = lookFrom(uno.appearance, uno.slug);
    const b = lookFrom(createBrute('Chirlo de la Cava').appearance, uno.slug);
    expect(a).toEqual(b);
  });

  it('toda apariencia posible resuelve piezas y colores validos', () => {
    for (let i = 0; i < 500; i++) {
      const peleon = createBrute(`peleon numero ${i}`);
      const look = lookFrom(peleon.appearance, peleon.slug);
      for (const name of Z_ORDER) {
        if (name === 'legBack' || name === 'legFront') continue;
        expect(look.parts[name]?.length ?? 0).toBeGreaterThan(0);
      }
      for (const color of Object.values(look.colors)) {
        expect(color).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });
});

group('cobertura de apariencia', () => {
  it('cada valor de cada campo tiene pieza propia: ni un clon', () => {
    // El objetivo medido de ARTE-Y-TOKENS.md §1.1. Si alguien amplia un rango
    // en el motor sin dibujar la pieza, este test lo caza.
    const rangos = { body: 3, head: 4, hair: 6, skinColor: 9, hairColor: 6, clothColor: 8 };
    const vistos = new Set<string>();

    for (let body = 0; body < rangos.body; body++) {
      for (let head = 0; head < rangos.head; head++) {
        for (let hair = 0; hair < rangos.hair; hair++) {
          const look = lookFrom(
            { body, head, hair, skinColor: 0, hairColor: 0, clothColor: 0 },
            'semilla-fija',
          );
          vistos.add(JSON.stringify([look.parts.torso, look.parts.head]));
        }
      }
    }
    // 3 x 4 x 6 = 72 siluetas distintas. Antes eran 2 x 2 x 4 = 16.
    expect(vistos.size).toBe(rangos.body * rangos.head * rangos.hair);
  });

  it('las paletas cubren exactamente su rango', () => {
    expect(PALETA.piel).toHaveLength(9);
    expect(PALETA.pelo).toHaveLength(6);
    expect(PALETA.ropa).toHaveLength(8);
  });

  it('la piel retirada se pinta con la mas oscura en uso, nunca dando la vuelta a la mas clara', () => {
    const base = { body: 0, head: 0, hair: 0, hairColor: 0, clothColor: 0 };
    const piel = (skinColor: number) => lookFrom({ ...base, skinColor }, 'piel').colors.piel;
    expect(piel(4)).toBe(PALETA.piel[3]);
    // El motor sigue sorteando la quinta: los que la tienen guardada la recuperan al volver.
    const sorteadas = new Set(
      Array.from({ length: 400 }, (_, i) => createBrute(`piel numero ${i}`).appearance.skinColor),
    );
    expect([...sorteadas].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('la faja nunca sale del mismo color que el jubon', () => {
    for (let i = 0; i < 400; i++) {
      const b = createBrute(`faja numero ${i}`);
      const look = lookFrom(b.appearance, b.slug);
      expect(look.colors.ropa2).not.toBe(look.colors.ropa);
    }
  });

  it('un peleon sin clothColor2 guardado sigue teniendo faja', () => {
    // Los creados antes de que el campo existiera: se deriva del slug, no se
    // rellena la base (ARTE-Y-TOKENS.md §1.3).
    const b = createBrute('Chirlo de la Cava');
    const { clothColor2: _sin, ...viejo } = b.appearance;
    expect(lookFrom(viejo, b.slug).colors.ropa2).toBe(lookFrom(b.appearance, b.slug).colors.ropa2);
  });

  it('un peleon sin sexo guardado se pinta igual que hoy', () => {
    const b = createBrute('Chirlo de la Cava');
    const { gender: _g, ...sinSexo } = b.appearance;
    expect(lookFrom(sinSexo, b.slug)).toEqual(lookFrom({ ...sinSexo, gender: 'male' }, b.slug));
  });

  it('la luchadora lleva torso propio y los mismos hombros que el hombre', () => {
    const b = createBrute('Rosca la Brava');
    for (const body of [0, 1, 2]) {
      const h = lookFrom({ ...b.appearance, body, gender: 'male' }, b.slug);
      const m = lookFrom({ ...b.appearance, body, gender: 'female' }, b.slug);
      expect(m.parts.torso).not.toEqual(h.parts.torso);
      expect(m.rig).toEqual(h.rig);
    }
  });
});

group('armas', () => {
  it('cada categoria da formas y el alcance las alarga', () => {
    for (const categoria of ['rapida', 'pesada', 'larga', 'arrojadiza'] as const) {
      const corta = weaponShapes({ category: categoria, reach: 1 });
      const larga = weaponShapes({ category: categoria, reach: 4 });
      expect(corta.length).toBeGreaterThan(0);
      expect(corta.length).toBe(larga.length);
      // Misma silueta, mas larga: las rutas no pueden salir iguales.
      expect(corta[0]?.d).not.toBe(larga[0]?.d);
      for (const shape of larga) expect(shape.d).not.toMatch(/NaN/);
    }
  });

  it('cada arma del catalogo tiene su silueta, distinta de las demas', () => {
    // Antes eran una por categoria: la chaira y la puntilla salian iguales, las tres
    // largas tambien, y los cuchillos de tiro eran una piedra.
    const siluetas = WEAPONS.map((w) =>
      JSON.stringify(weaponShapes({ id: w.id, category: w.category, reach: w.reach })),
    );
    expect(new Set(siluetas).size).toBe(WEAPONS.length);
    // Por las rutas: la de su categoria en otro color seria la misma silueta.
    const rutas = (formas: Shape[]) => formas.map((s) => s.d);
    for (const w of WEAPONS) {
      const propia = weaponShapes({ id: w.id, category: w.category, reach: w.reach });
      const deCategoria = weaponShapes({ category: w.category, reach: w.reach });
      expect(rutas(propia), w.id).not.toEqual(rutas(deCategoria));
    }
  });
});

group('scalePath', () => {
  it('revienta en vez de corromper si la ruta lleva un arco', () => {
    // Los arcos tienen siete parametros y solo dos son un punto: escalarlos por
    // pares deforma la figura sin avisar. Mejor fallar al escribir la pieza.
    expect(() => weaponShapes({ category: 'rapida', reach: 3 })).not.toThrow();
    const conArco: Shape[] = [{ d: 'M 0 0 a 5 5 0 1 0 0.1 0 Z', fill: 'metal' }];
    expect(() => scaleForTest(conArco[0]?.d ?? '')).toThrow(/arcos/);
  });
});

group('expresiones', () => {
  const rasgos = { head: 1, hair: 3, beard: 2, brow: 1, mouth: 3, mark: 4 };

  it('cada expresion tiene una cara propia, y la neutral es la de siempre', () => {
    const { debajo, caras, encima } = cabezaPorCapas(rasgos);
    const vistas = new Set(EXPRESIONES.map((e) => JSON.stringify(caras[e])));
    expect(vistas.size).toBe(EXPRESIONES.length);
    for (const e of EXPRESIONES) expect(caras[e].length).toBeGreaterThan(0);

    const peleon = createBrute('Huaso del Arrabal');
    const look = lookFrom(peleon.appearance, peleon.slug);
    expect(look.parts.head).toEqual([
      ...look.cabeza.debajo,
      ...look.cabeza.caras.neutral,
      ...look.cabeza.encima,
    ]);
    // El parche va encima de la cara: tapa el ojo con cualquier gesto.
    expect(encima.length).toBeGreaterThan(0);
    expect(debajo.length).toBeGreaterThan(0);
  });

  it('parpadear solo cierra los ojos: la boca es la del personaje', () => {
    const { caras } = cabezaPorCapas(rasgos);
    // La boca 3 (mellada) reposa con la sonrisa, que es una sola linea.
    const sinOjos = (shapes: Shape[]) => shapes.slice(-1);
    expect(sinOjos(caras.parpadeo)).toEqual(sinOjos(caras.neutral));
  });

  it('sin las cejas del personaje en los gestos que las contradicen; con las suyas en los demas', () => {
    const { caras } = cabezaPorCapas(rasgos);
    // Las dos primeras formas de la cara tranquila son las cejas (ceja 1).
    const cejas = JSON.stringify(caras.neutral.slice(0, 2));
    const lleva = (shapes: Shape[]) => JSON.stringify(shapes.slice(0, 2)) === cejas;
    for (const e of ['dolor', 'derrotado', 'alegria', 'esfuerzo'] as const) {
      expect(lleva(caras[e])).toBe(false);
    }
    for (const e of ['parpadeo'] as const) expect(lleva(caras[e])).toBe(true);
    // La socarrona conserva la izquierda y enarca la derecha.
    expect(JSON.stringify(caras.socarrona[0])).toBe(JSON.stringify(caras.neutral[0]));
    expect(JSON.stringify(caras.socarrona[1])).not.toBe(JSON.stringify(caras.neutral[1]));
  });
});

group('bichos', () => {
  // Sin entrada propia, pixiScene pinta un chucho sin avisar.
  it('cada bicho del catalogo tiene su silueta', () => {
    for (const pet of PETS) {
      expect(MASCOTAS[pet.id]?.length ?? 0, pet.id).toBeGreaterThan(0);
    }
  });

  // Los puntos de arco son ojos; lo demas tiene que medirse en pares x,y.
  const esPunto = (s: Shape) => /[aA]/.test(s.d);

  it('las rutas solo usan M/L/Q/Z, que es lo que sabe medir cajaMascota', () => {
    for (const [id, shapes] of Object.entries(MASCOTAS)) {
      for (const s of shapes.filter((x) => !esPunto(x))) {
        expect(s.d, id).toMatch(/^[MLQZ\d\s.-]+$/);
      }
    }
  });

  it('el pelaje es suyo: ninguna usa los tintes del peleon', () => {
    const delPeleon = new Set(['piel', 'pelo', 'ropa', 'ropa2']);
    for (const [id, shapes] of Object.entries(MASCOTAS)) {
      for (const s of shapes) expect(delPeleon.has(s.fill), `${id}: ${s.fill}`).toBe(false);
    }
  });

  it('cada una con su color de cuerpo', () => {
    // El que mas se repite es el del cuerpo.
    const cuerpo = (shapes: Shape[]) => {
      const cuenta = new Map<string, number>();
      for (const s of shapes) cuenta.set(s.fill, (cuenta.get(s.fill) ?? 0) + 1);
      return [...cuenta].sort((a, b) => b[1] - a[1])[0]?.[0];
    };
    const colores = Object.values(MASCOTAS).map(cuerpo);
    expect(new Set(colores).size).toBe(colores.length);
  });

  it('lo que va sin trazo queda dentro de la silueta, no en el borde', () => {
    // Una cola o unas cerdas sin trazo se leian como una mancha suelta.
    for (const id of Object.keys(MASCOTAS)) {
      const caja = cajaMascota(id);
      for (const s of formasMascota(id).filter((x) => x.stroke === false && !esPunto(x))) {
        const n = (s.d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
        for (let i = 0; i + 1 < n.length; i += 2) {
          expect(n[i] ?? 0, id).toBeGreaterThan(-caja.detras);
          expect(n[i] ?? 0, id).toBeLessThan(caja.delante);
          expect(n[i + 1] ?? 0, id).toBeGreaterThan(-caja.alto);
        }
      }
    }
  });

  it('el tamano sube con lo que cuesta el bicho', () => {
    const porVida = [...PETS].sort((a, b) => a.hp - b.hp);
    const altos = porVida.map((p) => cajaMascota(p.id).alto);
    for (let i = 1; i < altos.length; i++) {
      expect(altos[i] ?? 0, porVida[i]?.id).toBeGreaterThan(altos[i - 1] ?? 0);
    }
    for (const pet of PETS) expect(ESCALA_MASCOTA[pet.id], pet.id).toBeDefined();
  });

  it('escalar una ruta con arco toca solo el centro y el radio', () => {
    const [punto] = formasMascota('jabali').filter(esPunto);
    expect(punto?.d).toMatch(/ a [\d.]+ [\d.]+ 0 1 0 0\.1 0 Z$/);
  });

  it('la caja mide la silueta, con el origen hacia el medio', () => {
    for (const pet of PETS) {
      const caja = cajaMascota(pet.id);
      expect(caja.alto, pet.id).toBeGreaterThan(30);
      // De ahi cuelgan la barra y el nombre: si el origen cae en el rabo o en
      // el hocico, quedan a un lado del bicho.
      expect(Math.abs(caja.delante - caja.detras), pet.id).toBeLessThanOrEqual(4);
    }
  });
});

group('luchadoras', () => {
  it('los seis peinados de luchadora son distintos entre si y de los del hombre', () => {
    const rasgos = { head: 0, beard: 0, brow: 0, mouth: 0, mark: 0 };
    const m = [0, 1, 2, 3, 4, 5].map((hair) =>
      JSON.stringify(montarCabeza({ ...rasgos, hair, gender: 'female' })),
    );
    const h = [0, 1, 2, 3, 4, 5].map((hair) => JSON.stringify(montarCabeza({ ...rasgos, hair })));
    expect(new Set(m).size).toBe(6);
    m.forEach((c) => expect(h).not.toContain(c));
  });

  it('una luchadora nunca lleva barba', () => {
    const rasgos = { head: 0, hair: 0, brow: 0, mouth: 0, mark: 0, gender: 'female' as const };
    const sin = montarCabeza({ ...rasgos, beard: 0 });
    for (const beard of [1, 2, 3, 4, 5]) expect(montarCabeza({ ...rasgos, beard })).toEqual(sin);
  });

  it('la mellada es la media sonrisa del mellado, abierta, y la misma en las luchadoras', () => {
    // Un bloque relleno se leia como caja, o como perilla en una cara de mujer.
    const rasgos = { head: 2, hair: 0, beard: 0, brow: 0, mark: 0, mouth: 3 };
    const socarrona = (gender?: 'female') => cabezaPorCapas({ ...rasgos, gender }).caras.socarrona;
    expect(socarrona().some((s) => s.fill === 'lengua')).toBe(true);
    // En reposo, boca cerrada: la sonrisa de la boca 0.
    const reposo = (mouth: number) => cabezaPorCapas({ ...rasgos, mouth }).caras.neutral;
    expect(reposo(3)).toEqual(reposo(0));
    // De la luchadora solo son suyas las cejas (mas altas) y las pestanas.
    const comun = (formas: Shape[]) =>
      formas.filter((s) => s.pieza !== 'ceja' && s.pieza !== 'pestana');
    expect(comun(socarrona('female'))).toEqual(comun(socarrona()));
  });

  it('el mellado ensena el hueco en todos los gestos con dientes, y los demas no', () => {
    const lados = new Set<number>();
    for (const head of [0, 1, 2, 3]) {
      const caras = (mouth: number) =>
        cabezaPorCapas({ head, hair: 0, beard: 0, brow: 0, mark: 0, mouth }).caras;
      for (const gesto of EXPRESIONES) {
        const donde = `cabeza ${head} ${gesto}`;
        const suya = caras(3)[gesto];
        const [dientes] = piezas(suya, 'dientes');
        const huecos = piezas(suya, 'hueco');
        expect(huecos, donde).toHaveLength(dientes === undefined ? 0 : 1);
        expect(piezas(caras(0)[gesto], 'hueco'), donde).toHaveLength(0);
        const [hueco] = huecos;
        if (dientes === undefined || hueco === undefined) continue;
        // Encima de los dientes y dentro de la fila...
        expect(suya.indexOf(hueco), donde).toBeGreaterThan(suya.indexOf(dientes));
        const fila = cajaFormas([dientes]);
        const falta = cajaFormas([hueco]);
        expect(falta.x, donde).toBeGreaterThan(fila.x);
        expect(falta.x + falta.ancho, donde).toBeLessThan(fila.x + fila.ancho);
        // ...y a un lado, al menos un diente fuera del medio: en medio parecian
        // dos paletas separadas, no un diente que falta.
        const corrido = centro(hueco)[0] - centro(dientes)[0];
        expect(Math.abs(corrido), donde).toBeGreaterThan(falta.ancho);
        lados.add(Math.sign(corrido));
      }
    }
    // Le falta siempre el mismo diente.
    expect(lados.size).toBe(1);
  });

  it('ni el pelo ni la diadema tapan las cejas, de frente y en guardia', () => {
    // Una ceja metida en el flequillo o bajo la venda llegaba al 100 %. La V del
    // esfuerzo queda fuera, que roza el nacimiento del pelo a proposito (es un ceno).
    const tapadas: string[] = [];
    for (const gender of [undefined, 'female'] as const) {
      for (let hair = 0; hair < 6; hair++) {
        for (let brow = 0; brow < 4; brow++) {
          for (const mark of [0, 5]) {
            for (const giro of [0, -0.5, 0.5]) {
              const c = cabezaPorCapas(
                { head: 0, hair, beard: 0, brow, mouth: 0, mark, gender },
                undefined,
                giro,
              );
              // Lo que va despues de la nariz: el pelo de encima.
              const iNariz = c.debajo.map((s) => s.pieza).lastIndexOf('nariz');
              expect(iNariz).toBeGreaterThan(-1);
              const pelo = c.debajo.slice(iNariz + 1);
              for (const gesto of ['neutral', 'parpadeo', 'socarrona'] as const) {
                const cejas = piezas(c.caras[gesto], 'ceja');
                expect(cejas, gesto).toHaveLength(2);
                const f = tapado(cejas, [...pelo, ...c.encima]);
                if (f > CEJA_TAPADA)
                  tapadas.push(
                    `${gender ?? 'male'} pelo ${hair} ceja ${brow} marca ${mark} giro ${giro} ${gesto}: ${Math.round(f * 100)} %`,
                  );
              }
            }
          }
        }
      }
    }
    expect(tapadas).toEqual([]);
  });

  it('con bigote, las bocas abiertas van debajo de el y las cerradas encima', () => {
    const caras = cabezaPorCapas({ head: 0, hair: 0, beard: 2, brow: 0, mouth: 0, mark: 0 }).caras;
    const bigote = (formas: Shape[]) => formas.at(-1)?.fill === 'pelo';
    for (const gesto of ['alegria', 'dolor', 'esfuerzo'] as const)
      expect(bigote(caras[gesto]), gesto).toBe(true);
    for (const gesto of ['neutral', 'parpadeo', 'derrotado'] as const)
      expect(bigote(caras[gesto]), gesto).toBe(false);
    // Sin bigote, nada de pelo en la cara.
    const lampino = cabezaPorCapas({
      head: 0,
      hair: 0,
      beard: 0,
      brow: 0,
      mouth: 0,
      mark: 0,
    }).caras;
    expect(lampino.alegria.some((s) => s.fill === 'pelo')).toBe(false);
  });

  it('ninguna boca ni rasgo pasa de la linea de la barbilla, en ninguna cabeza ni giro', () => {
    const fuera: string[] = [];
    for (const gender of [undefined, 'female'] as const) {
      for (let head = 0; head < 4; head++) {
        const craneo = piezas(
          cabezaPorCapas({ head, hair: 0, beard: 0, brow: 0, mouth: 0, mark: 0 }).debajo,
          'craneo',
        );
        expect(craneo).toHaveLength(1);
        const borde = bordeDeBarbilla(craneo);
        for (const giro of [0, ...GIROS]) {
          for (let mouth = 0; mouth < 4; mouth++) {
            const caras = cabezaPorCapas(
              { head, hair: 0, beard: 0, brow: 0, mouth, mark: 0, gender },
              undefined,
              giro,
            ).caras;
            for (const [gesto, formas] of Object.entries(caras)) {
              for (const s of formas) {
                if (/[aA]/.test(s.d)) continue;
                const medio = (s.trazo ?? (s.stroke === false ? 0 : 3)) / 2;
                if (puntosDe(s.d).some(([x, y]) => y > borde(x) - medio + 0.01)) {
                  fuera.push(
                    `cabeza ${head} giro ${giro} boca ${mouth} ${gender ?? 'male'} ${gesto}`,
                  );
                }
              }
            }
          }
        }
      }
    }
    expect(fuera).toEqual([]);
  });

  it('cada peinado de luchadora encaja bajo un sombrero', () => {
    // Con un sombrero (vacio) no se pinta la capa `encima`, sino `bajoSombrero`.
    const rasgos = { head: 0, beard: 0, brow: 0, mouth: 0, mark: 0, gender: 'female' as const };
    for (const hair of [0, 1, 2, 3, 4, 5]) {
      expect(montarCabeza({ ...rasgos, hair }, [])).not.toEqual(montarCabeza({ ...rasgos, hair }));
    }
  });

  it('el monio no asoma bajo un sombrero', () => {
    const rasgos = {
      head: 0,
      hair: 0,
      beard: 0,
      brow: 0,
      mouth: 0,
      mark: 0,
      gender: 'female' as const,
    };
    expect(piezas(montarCabeza(rasgos), 'monio')).not.toHaveLength(0);
    expect(piezas(montarCabeza(rasgos, []), 'monio')).toHaveLength(0);
  });

  const rasgosM = {
    head: 0,
    hair: 0,
    beard: 0,
    brow: 0,
    mouth: 0,
    mark: 0,
    gender: 'female' as const,
  };

  it('la luchadora lleva pestanas en cada gesto salvo dolor y derrotado', () => {
    const h = cabezaPorCapas({ ...rasgosM, gender: undefined });
    const m = cabezaPorCapas(rasgosM);
    for (const e of EXPRESIONES) {
      const extra = m.caras[e].length - h.caras[e].length;
      if (e === 'dolor' || e === 'derrotado') expect(extra).toBe(0);
      else expect(extra).toBeGreaterThan(0);
    }
  });

  it('las pestanas de la luchadora dejan ver sus cejas en todos los gestos', () => {
    // Por eso las suyas van mas altas que las del hombre: a la misma altura, el
    // parpado se las comia.
    for (const brow of [0, 1, 2, 3]) {
      const { caras } = cabezaPorCapas({ ...rasgosM, brow });
      for (const gesto of EXPRESIONES) {
        const cejas = piezas(caras[gesto], 'ceja');
        const pestanas = piezas(caras[gesto], 'pestana');
        if (cejas.length === 0 || pestanas.length === 0) continue;
        expect(tapado(cejas, pestanas), `ceja ${brow} ${gesto}`).toBeLessThanOrEqual(CEJA_TAPADA);
      }
    }
  });

  it('las cejas del personaje siguen siendo las suyas, y las del gesto son de todos', () => {
    const cejas = (r: Rasgos, gesto: Expresion) => piezas(cabezaPorCapas(r).caras[gesto], 'ceja');
    const hombre = { ...rasgosM, gender: undefined };
    for (const r of [rasgosM, hombre]) {
      expect(cejas(r, 'neutral')).toHaveLength(2);
      expect(cejas(r, 'parpadeo')).toEqual(cejas(r, 'neutral'));
      expect(cejas(r, 'socarrona')[0]).toEqual(cejas(r, 'neutral')[0]);
    }
    // La V del esfuerzo y la ceja enarcada son del gesto, no del personaje.
    expect(cejas(rasgosM, 'esfuerzo')).toEqual(cejas(hombre, 'esfuerzo'));
    expect(cejas(rasgosM, 'socarrona')[1]).toEqual(cejas(hombre, 'socarrona')[1]);
  });

  it('con chirlo, la luchadora lleva el claro grande', () => {
    const m = cabezaPorCapas({ ...rasgosM, mark: 3 });
    const h = cabezaPorCapas({ ...rasgosM, mark: 3, gender: undefined });
    expect(m.caras.neutral[0]).not.toEqual(h.caras.neutral[0]);
    expect(m.caras.neutral[0]?.fill).toBe('piel');
    // Sin chirlo no hay claro.
    expect(cabezaPorCapas(rasgosM).caras.neutral[0]?.fill).toBe('oscuro');
  });

  it('lookFrom pasa el sexo a la cabeza', () => {
    const b = createBrute('Rosca la Brava');
    const h = lookFrom({ ...b.appearance, gender: 'male' }, b.slug);
    const m = lookFrom({ ...b.appearance, gender: 'female' }, b.slug);
    expect(m.parts.head).not.toEqual(h.parts.head);
  });
});

group('el arma suelta, para el glosario', () => {
  it('los punos son el puno del peleon, no la silueta de las armas ligeras', () => {
    expect(formasArmaSuelta(FISTS.id)).toEqual(PUNO);
  });

  it('cada arma es la misma que lleva en la mano', () => {
    for (const w of WEAPONS) {
      expect(formasArmaSuelta(w.id)).toEqual(
        weaponShapes({ id: w.id, category: w.category, reach: w.reach }),
      );
    }
  });

  it('la caja envuelve el dibujo y una larga mide mas que una ligera', () => {
    for (const w of [FISTS, ...WEAPONS]) {
      const caja = cajaFormas(formasArmaSuelta(w.id));
      expect(caja.ancho, w.id).toBeGreaterThan(0);
      expect(caja.alto, w.id).toBeGreaterThan(0);
    }
    const chaira = cajaFormas(formasArmaSuelta('chaira'));
    const chuzo = cajaFormas(formasArmaSuelta('chuzo'));
    expect(getWeapon('chuzo').reach).toBeGreaterThan(getWeapon('chaira').reach);
    expect(chuzo.ancho).toBeGreaterThan(chaira.ancho);
  });

  it('la caja de una forma conocida es la de sus puntos', () => {
    expect(cajaFormas([{ d: 'M -2 -3 L 4 -3 L 4 5 Z', fill: 'metal' }])).toEqual({
      x: -2,
      y: -3,
      ancho: 6,
      alto: 8,
    });
  });
});

group('atuendos', () => {
  const b = createBrute('Chirlo de la Cava');

  it('el de siempre es el jubón: quien se queda como estaba no cambia de ropa', () => {
    // Se guarda el numero, no el nombre: reordenar `ATUENDOS` vestiria de otra
    // cosa a los que eligieron quedarse con el suyo.
    expect(ATUENDOS[0]?.nombre).toBe('jubón');
  });

  it('cada atuendo viste los seis cuerpos y aguanta todos los giros', () => {
    for (const [outfit] of ATUENDOS.entries()) {
      const vistos = new Set<string>();
      for (const gender of ['male', 'female'] as const) {
        for (let body = 0; body < 3; body++) {
          const look = lookFrom({ ...b.appearance, outfit, body, gender }, b.slug);
          expect(look.torsos).toHaveLength(GIROS.length);
          // La silueta va primero: de ella sale la costura del costado al girar.
          expect(look.parts.torso?.[0]?.fill).toBe('ropa');
          vistos.add(JSON.stringify(look.parts.torso));
        }
      }
      expect(vistos.size, ATUENDOS[outfit]?.nombre).toBe(6);
    }
  });

  it('seis atuendos, seis torsos distintos', () => {
    const torsos = ATUENDOS.map((_, outfit) =>
      JSON.stringify([
        lookFrom({ ...b.appearance, outfit }, b.slug).parts.torso,
        lookFrom({ ...b.appearance, outfit }, b.slug).parts.armFront,
      ]),
    );
    expect(new Set(torsos).size).toBe(ATUENDOS.length);
  });

  it('el mandil va sobre la faja y gira entero en guardia', () => {
    const look = lookFrom({ ...b.appearance, outfit: 3 }, b.slug);
    const torso = look.torsos[GIROS.indexOf(0)]!;
    const mandil = (formas: Shape[]) => piezas(formas, 'mandil')[0]!;
    const iFaja = torso.findIndex((f) => f.fija);
    expect(iFaja).toBeGreaterThan(-1);
    expect(torso.indexOf(mandil(torso))).toBeGreaterThan(iFaja);
    // Donde cae el medio de su canto de abajo.
    const bajo = ({ d }: Shape) => {
      const puntos = puntosDe(d);
      const y = Math.max(...puntos.map((p) => p[1]));
      const xs = puntos.filter((p) => p[1] > y - 0.01).map(([x]) => x);
      return (Math.min(...xs) + Math.max(...xs)) / 2;
    };
    expect(bajo(mandil(torso))).toBeCloseTo(0, 5);
    // Sin `gira`, el bajo no se movia: la torsion es 0 por debajo de la faja.
    expect(bajo(mandil(look.torsos[GIROS.indexOf(0.5)]!))).toBeGreaterThan(1.5);
  });

  it('en guardia los tirantes giran con el pecho y solo la faja se queda quieta', () => {
    const look = lookFrom({ ...b.appearance, outfit: 2 }, b.slug);
    const deFrente = look.torsos[GIROS.indexOf(0)]!;
    const enGuardia = look.torsos[GIROS.indexOf(0.5)]!;
    const faja = (formas: Shape[]) => formas.find((f) => f.fija)!;
    const tirantes = (formas: Shape[]) => piezas(formas, 'tirante');
    expect(tirantes(deFrente)).not.toHaveLength(0);
    expect(faja(enGuardia).d).toBe(faja(deFrente).d);
    tirantes(enGuardia).forEach((t, i) => expect(t.d).not.toBe(tirantes(deFrente)[i]!.d));
    // La costura del costado va justo debajo de la faja, no de los tirantes.
    const iFaja = enGuardia.findIndex((f) => f.fija);
    expect(enGuardia[iFaja - 1]?.pieza).toBe('costura');
  });

  it('un peleon sin atuendo guardado saca el suyo del slug', () => {
    const { outfit: _o, ...viejo } = b.appearance;
    const derivado = campoDeApariencia(b.slug, 'outfit');
    expect(lookFrom(viejo, b.slug)).toEqual(lookFrom({ ...viejo, outfit: derivado }, b.slug));
  });

  it('el rango del motor y los atuendos dibujados coinciden', () => {
    const vistos = new Set<number>();
    for (let i = 0; i < 300; i++) vistos.add(createBrute(`atuendo ${i}`).appearance.outfit ?? -1);
    expect([...vistos].sort()).toEqual(ATUENDOS.map((_, i) => i));
  });
});

group('brillo de la pupila', () => {
  const base = {
    body: 0,
    head: 0,
    hair: 0,
    hairColor: 0,
    clothColor: 0,
    brow: 1,
    mouth: 1,
    beard: 0,
    mark: 0,
  };

  it('es el mismo en todas las pieles: ninguna lleva formas que no lleven las demas', () => {
    const formas = (skinColor: number) =>
      lookFrom({ ...base, skinColor }, 'pieles').cabezas.map((c) =>
        Object.entries(c.caras).map(
          ([e, f]) => `${e}:${f.map((s) => `${s.fill}${s.d}`).join('|')}`,
        ),
      );
    PALETA.piel.forEach((_, skinColor) => expect(formas(skinColor)).toEqual(formas(0)));
  });

  it('los ojos abiertos lo llevan, y en el mismo lado de los dos ojos', () => {
    const cara = lookFrom({ ...base, skinColor: 4 }, 'pieles').cabeza.caras;
    const abiertos = EXPRESIONES.filter((gesto) => piezas(cara[gesto], 'pupila').length > 0);
    expect(abiertos).toContain('neutral');
    for (const gesto of abiertos) {
      const pupilas = piezas(cara[gesto], 'pupila').map(centro);
      const brillos = piezas(cara[gesto], 'brillo').map(centro);
      expect(brillos, gesto).toHaveLength(pupilas.length);
      // Corrido lo mismo respecto al centro de cada ojo: la luz viene de un sitio.
      const corrido = brillos.map(([x, y], i) => [x - pupilas[i]![0], y - pupilas[i]![1]]);
      for (const [dx, dy] of corrido) {
        expect(dx, gesto).toBeCloseTo(corrido[0]![0]!);
        expect(dy, gesto).toBeCloseTo(corrido[0]![1]!);
      }
    }
  });
});
