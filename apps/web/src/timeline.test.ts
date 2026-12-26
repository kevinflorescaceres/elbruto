/**
 * La linea de tiempo montada, muestreada fotograma a fotograma. Las hojas de
 * contacto pintan cada animacion sola, y lo que se rompe es lo que pasa cuando
 * se solapan: la vuelta de un golpe suena encima del siguiente. Por eso aqui
 * se monta el combate de verdad (con un rig sin dibujo) y se mira la pose.
 */
import { describe as group, expect, it, vi } from 'vitest';
import { Container } from 'pixi.js';
import { createBrute, growTo, mulberry32, simulate, simulateTeams } from '@camorra/engine';
import { planFight, type Move, type Scene } from './fightScene.js';
import { ANIMATIONS, ESQUIVA_CAE, seCogeADosManos } from './art/poses.js';
import {
  ANTEBRAZO_HASTA_PUNO,
  brazoAtrasDelante,
  girar,
  hombrosGirados,
  LARGO_BRAZO,
  type PartName,
} from './art/parts.js';

/** Los letreros flotantes, en el orden en que se crean, para mirar donde salen. */
const flotantes = vi.hoisted(() => [] as { x: number; y: number; width: number }[]);

/** El arma que lleva cada actor en la mano ahora mismo, por id, segun `changeWeapon`. */
const enMano = vi.hoisted(() => new Map<string, string>());

/** La raiz de cada actor, por id, para mirar en que orden se pintan. */
const raices = vi.hoisted(() => new Map<string, import('pixi.js').Container>());
/** El cuerpo de cada uno: su escala dice hacia donde mira. */
const cuerpos = vi.hoisted(() => new Map<string, { scale: { x: number } }>());

/** Lo que se lanza o salta (proyectiles, armas sueltas, cascos y gotas), en orden de creacion. */
const piezas = vi.hoisted(() => [] as { alpha: number }[]);
/** Las armas enteras que salen de la mano (lanzadas o soltadas), en orden de creacion. */
const armasSueltas = vi.hoisted(() => [] as import('pixi.js').Container[]);

/** El decorado de cada combate montado, para mirar su cache. */
const decorados = vi.hoisted(() => [] as import('pixi.js').Container[]);

/** Las partes de cada rig, por id de actor, para leerlas desde el test. */
const rigs = new Map<
  string,
  {
    parts: Map<PartName, Container>;
    base: Map<PartName, { x: number; y: number }>;
    giro: { valor: number };
    mano: Container;
  }
>();

vi.mock('./pixiScene.js', async (original) => {
  const real = await original<typeof import('./pixiScene.js')>();
  const { lookFrom } = await import('./art/parts.js');
  const vacio = () => new Container();
  return {
    ...real,
    drawEscenario: () => {
      const c = new Container();
      decorados.push(c);
      return c;
    },
    makeFloater: (texto: string) => {
      const c = new Container();
      // Sin lienzo no hay letra que medir: a ojo, media altura por caracter.
      Object.defineProperty(c, 'width', { value: texto.length * 19 });
      flotantes.push(c);
      return c;
    },
    makeImpacto: vacio,
    makeRing: vacio,
    makeArmaSuelta: () => {
      const c = new Container();
      piezas.push(c);
      armasSueltas.push(c);
      return c;
    },
    makeArmaRota: () =>
      [-10, 0, 10].map((desde) => {
        const trozo = new Container();
        piezas.push(trozo);
        return { trozo, desde };
      }),
    makeAnicos: () => {
      const cascos = [new Container()];
      const gotas = [new Container()];
      piezas.push(...cascos, ...gotas);
      return { cascos, gotas };
    },
    changeWeapon: (view: { actor: { id: string } }, weapon: string) => {
      enMano.set(view.actor.id, weapon);
    },
    drawActor: (actor: import('./fightScene.js').Actor) => {
      const root = new Container();
      raices.set(actor.id, root);
      root.x = actor.home.x * real.SIZE.width;
      const body = new Container();
      cuerpos.set(actor.id, body);
      body.scale.set(actor.facing * real.ESCALA_ACTOR, real.ESCALA_ACTOR);
      root.addChild(body);
      if (actor.appearance === null) {
        return {
          root,
          body,
          rig: null,
          sombra: new Container(),
          hpFill: null,
          hpDom: null,
          nombre: null,
          barra: null,
          actor,
        };
      }
      const look = lookFrom(actor.appearance, actor.slug);
      const parts = new Map<PartName, Container>();
      const base = new Map<PartName, { x: number; y: number }>();
      for (const joint of look.rig) {
        const node = new Container();
        node.position.set(joint.at[0], joint.at[1]);
        parts.set(joint.name, node);
        base.set(joint.name, { x: joint.at[0], y: joint.at[1] });
      }
      const giro = { valor: 0 };
      const mano = new Container();
      rigs.set(actor.id, { parts, base, giro, mano });
      const rig = {
        root: new Container(),
        parts,
        hand: mano,
        arma: new Container(),
        base,
        caras: new Map(),
        torsos: [],
        cabezas: [],
        giro,
        tumbado: { valor: 0 },
        colors: look.colors,
      };
      const sombra = new Container();
      return {
        root,
        body,
        rig,
        sombra,
        hpFill: null,
        hpDom: null,
        nombre: null,
        barra: null,
        actor,
      };
    },
  };
});

const { ajustarResolucion, buildTimeline } = await import('./timeline.js');
const { ENCUADRE, ESCALA_ACTOR, SIZE } = await import('./escala.js');

const sitioDe = (l: (typeof flotantes)[number] | undefined) => ({
  x: l?.x ?? NaN,
  y: l?.y ?? NaN,
  medio: (l?.width ?? NaN) / 2,
});

function fight(seed: number) {
  const rng = mulberry32(seed);
  const level = (seed % 30) + 1;
  const a = growTo(createBrute(`linea-${seed}-a`), level, rng);
  const b = growTo(createBrute(`linea-${seed}-b`), level, rng);
  return {
    ...simulate(a, b, seed * 17 + 3),
    snapshotA: { appearance: a.appearance, slug: a.slug },
    snapshotB: { appearance: b.appearance, slug: b.slug },
  };
}

type Pose = Move & { kind: 'pose' };

/** Cada golpe de un combo con el instante en que pega: el del impacto siguiente. */
function golpesEncadenados(scene: Scene): { golpe: Pose; contacto: number; turno: number }[] {
  const out: { golpe: Pose; contacto: number; turno: number }[] = [];
  scene.beats.forEach((beat, i) => {
    for (const move of beat.moves) {
      if (move.kind !== 'pose' || move.encadena !== true || move.parada === true) continue;
      const siguiente = scene.beats[i + 1];
      if (siguiente !== undefined) {
        out.push({ golpe: move, contacto: siguiente.at, turno: beat.duration });
      }
    }
  });
  return out;
}

function leer(parts: Map<PartName, Container>) {
  const p = (name: PartName) => parts.get(name) ?? new Container();
  return {
    brazoDelante: p('armFront'),
    antebrazoDelante: p('forearmFront'),
    brazoAtras: p('armBack'),
    antebrazoAtras: p('forearmBack'),
  };
}

/**
 * El centro del puno, en el sistema del torso. `hombro` es lo que el giro del
 * torso corre el hombro: en el rig de verdad lo pone `colocarHombros` al pintar,
 * y este rig de prueba no se pinta.
 */
function puno(brazo: Container, antebrazo: Container, hombro = 0): [number, number] {
  const [cx, cy] = girar(0, LARGO_BRAZO, brazo.rotation);
  const [px, py] = girar(0, ANTEBRAZO_HASTA_PUNO, brazo.rotation + antebrazo.rotation);
  return [hombro + brazo.x + cx + px, brazo.y + cy + py];
}

/** Cuantas veces hay que ver cada clase de golpe para darla por probada. */
const VECES = 3;

// Cada prueba monta y recorre decenas de peleas: en una maquina de CI lenta, los 5 s de serie no alcanzan.
group('buildTimeline', { timeout: 30_000 }, () => {
  it('en cada golpe de un combo el brazo que pega llega estirado y el otro sigue en guardia', () => {
    // Cada clase de golpe tiene sus propias reglas. Basta con verlas todas unas
    // cuantas veces: montar y recorrer ciento sesenta combates tardaba mas de 5 s.
    const vistos = {
      punos: 0,
      cruzados: 0,
      pesadaDosManos: 0,
      pesadaUnaMano: 0,
      largaDosManos: 0,
      largaUnaMano: 0,
      remates: 0,
    };
    const bastan = () => Object.values(vistos).every((n) => n >= VECES);
    // Las clases que cuenta un golpe, sacadas del guion sin montar la escena:
    // montar la linea de tiempo es lo caro, y la pesada a una mano sale en pocos
    // combates (con el motor 8 hicieron falta 131). Un combate que no trae nada
    // que falte ver no se monta. Repite el reparto de abajo: si cambia alli,
    // cambia aqui.
    type Clase = keyof typeof vistos;
    const clases = (golpe: Pose): Clase[] => {
      const out: Clase[] = golpe.remata === true ? ['remates'] : [];
      if (golpe.anim === 'attackCruzado') return [...out, 'cruzados'];
      const pesada = golpe.anim === 'attackPesada';
      if (!pesada && golpe.anim !== 'attackLarga') return [...out, 'punos'];
      const unaMano = golpe.arma !== undefined && !seCogeADosManos(golpe.arma);
      if (pesada) return [...out, unaMano ? 'pesadaUnaMano' : 'pesadaDosManos'];
      return [...out, unaMano ? 'largaUnaMano' : 'largaDosManos'];
    };
    for (let seed = 0; seed < 400 && !bastan(); seed++) {
      rigs.clear();
      const scene = planFight(fight(seed));
      const golpes = golpesEncadenados(scene);
      if (!golpes.some(({ golpe }) => clases(golpe).some((c) => vistos[c] < VECES))) continue;
      const tl = buildTimeline(new Container(), scene, () => undefined, { A: null, B: null });
      tl.pause();
      for (const { golpe, contacto, turno } of golpes) {
        const rig = rigs.get(golpe.id);
        if (rig === undefined) continue;
        const { brazoDelante, antebrazoDelante, brazoAtras, antebrazoAtras } = leer(rig.parts);
        // Un pelo despues del contacto: el gesto ya ha llegado.
        tl.seek(contacto + 0.01, false);
        const dx = brazoAtras.x - (rig.base.get('armBack')?.x ?? 0);
        const capa = brazoAtrasDelante(rig.giro.valor);
        const donde = `semilla ${seed}, ${golpe.anim} en ${contacto.toFixed(2)}`;

        if (golpe.anim === 'attackCruzado') {
          vistos.cruzados++;
          // El brazo de atras, por delante del torso y con el hombro adelantado:
          // antes, la vuelta del golpe anterior lo mandaba detras justo aqui.
          expect(brazoAtras.rotation, donde).toBeLessThan(-1);
          expect(capa, donde).toBe(true);
          // El de delante, recogido en guardia: antebrazo doblado hacia arriba.
          expect(antebrazoDelante.rotation, donde).toBeLessThan(-1.5);
          // El hombro de atras llega con el giro del torso, no despegado de el:
          // el giro lo pone el pintado (`colocarHombros`) y la pose solo su
          // juego, nada mas.
          expect(rig.giro.valor, donde).toBeGreaterThan(0.9);
          expect(dx, donde).toBeLessThanOrEqual(4.01);
        } else {
          const cuerpoEntero = golpe.anim === 'attackPesada' || golpe.anim === 'attackLarga';
          if (cuerpoEntero) {
            // Tranca, chuzo, banqueta...: el torso girado al rival. El arma, en
            // pantalla (la mano gira sobre el antebrazo, y todo sobre el torso):
            // la larga le apunta recta; la pesada cae sobre el desde arriba, hacia
            // delante y abajo. Recta al frente, la banqueta se leia como una lanza.
            const torso = rig.parts.get('torso')?.rotation ?? 0;
            const giro = torso + brazoDelante.rotation + antebrazoDelante.rotation;
            const arma = Math.atan2(
              Math.sin(giro + rig.mano.rotation),
              Math.cos(giro + rig.mano.rotation),
            );
            if (golpe.anim === 'attackLarga') expect(Math.abs(arma), donde).toBeLessThan(0.8);
            else {
              expect(arma, donde).toBeGreaterThan(0.3);
              expect(arma, donde).toBeLessThan(1.3);
            }
            expect(rig.giro.valor, donde).toBeGreaterThan(0.9);
          }
          const pesada = golpe.anim === 'attackPesada';
          if (cuerpoEntero && golpe.arma !== undefined && !seCogeADosManos(golpe.arma)) {
            if (pesada) vistos.pesadaUnaMano++;
            else vistos.largaUnaMano++;
            // A una mano, el brazo libre sigue en guardia, delante del pecho.
            expect(capa, donde).toBe(true);
          } else if (cuerpoEntero) {
            if (pesada) vistos.pesadaDosManos++;
            else vistos.largaDosManos++;
            // A dos manos, con el torso girado: el brazo de atras se acerca a
            // quien mira y cruza el pecho desde su hombro (por detras del de
            // delante) hasta el mango.
            expect(capa, donde).toBe(true);
            const corrido = hombrosGirados(
              rig.base.get('armFront')?.x ?? 0,
              rig.base.get('armBack')?.x ?? 0,
              rig.giro.valor,
            );
            expect(brazoAtras.x + corrido.atras, donde).toBeLessThan(
              brazoDelante.x + corrido.delante,
            );
            const [fx, fy] = puno(brazoDelante, antebrazoDelante, corrido.delante);
            const [bx, by] = puno(brazoAtras, antebrazoAtras, corrido.atras);
            expect(Math.hypot(bx - fx, by - fy), donde).toBeLessThan(16);
          } else {
            vistos.punos++;
            expect(brazoDelante.rotation, donde).toBeLessThan(-1.2);
            // Sin arma de dos manos, la de atras va en guardia delante del pecho,
            // y el torso gira poco: medio paso hacia el rival.
            expect(capa, donde).toBe(true);
            expect(rig.giro.valor, donde).toBeCloseTo(0.5, 1);
          }
        }

        if (golpe.remata === true) {
          vistos.remates++;
          // El remate se queda clavado: cuanto sigue el brazo donde pego. La
          // animacion dura `turno / contacto`; un golpe normal se sostiene un
          // 15% de eso y se deja ir, el remate un 25% sin moverse.
          const brazo = golpe.anim === 'attackCruzado' ? brazoAtras : brazoDelante;
          const pego = brazo.rotation;
          let clavado = 0;
          for (let dt = 0; dt < 0.3; dt += 1 / 240) {
            tl.seek(contacto + 0.01 + dt, false);
            if (Math.abs(brazo.rotation - pego) > 0.02) break;
            clavado = dt;
          }
          const dura = turno / (ANIMATIONS[golpe.anim].contacto ?? 1);
          expect(clavado, donde).toBeGreaterThan(0.21 * dura);
        }
      }
      tl.kill();
    }
    for (const [clase, veces] of Object.entries(vistos)) {
      expect(veces, clase).toBeGreaterThanOrEqual(VECES);
    }
  });

  it('al cambiar la resolucion el decorado se vuelve a cachear a la nueva', () => {
    const scene = planFight(fight(1));
    const tl = buildTimeline(
      new Container(),
      scene,
      () => undefined,
      { A: null, B: null },
      { resolucion: 1 },
    );
    const decorado = decorados.at(-1);
    const cache = () => decorado?.renderGroup?.textureOptions.resolution ?? 0;
    const antes = cache();
    expect(decorado?.isCachedAsTexture).toBe(true);
    // Lo que Pixi mira para pintar la textura de nuevo en el proximo fotograma.
    if (decorado?.renderGroup) decorado.renderGroup.textureNeedsUpdate = false;

    ajustarResolucion(tl, 2);
    expect(cache()).toBeCloseTo(antes * 2);
    expect(decorado?.renderGroup?.textureNeedsUpdate).toBe(true);
  });

  it('del decorado solo se guarda lo que se ve, con margen para el temblor', () => {
    const tl = buildTimeline(
      new Container(),
      planFight(fight(1), 'delante'),
      () => undefined,
      { A: null, B: null },
      { resolucion: 1, ancho: 512 },
    );
    const decorado = decorados.at(-1);
    // Con algo dentro, como el de verdad: Pixi se guarda los limites de lo que no cambia.
    decorado?.addChild(new Container());
    const caja = () => decorado?.getLocalBounds();
    ajustarResolucion(tl, 1, 500);
    // Lo mas que se mueve el mundo es 9 (`temblor`), y el fondo va agrandado 1.03.
    expect(((caja()?.width ?? 0) / 2) * 1.03).toBeGreaterThan(500 / 2 + 9);
    expect(caja()?.width).toBeLessThan(600);

    // Al girar o ensanchar la ventana se ve mas, y no puede faltar fondo.
    ajustarResolucion(tl, 1, SIZE.width);
    expect(caja()?.width).toBe(SIZE.width);
  });

  it('en 2v2, los caidos no acaban uno encima del otro ni con el ganador encima', () => {
    // Lo que mide tumbado, de la coronilla a las botas (`TUMBADO` en timeline.ts).
    const largo = 115 * ESCALA_ACTOR;
    let parejas = 0;
    for (let seed = 0; seed < 30; seed++) {
      raices.clear();
      const rng = mulberry32(seed);
      const level = (seed % 25) + 3;
      const uno = (n: string) => growTo(createBrute(`caidos-${seed}-${n}`), level, rng);
      const [a0, a1, b0, b1] = [uno('a0'), uno('a1'), uno('b0'), uno('b1')];
      const snap = (b: ReturnType<typeof uno>) => ({
        appearance: b.appearance,
        slug: b.slug,
        name: b.name,
      });
      const r = simulateTeams([a0, a1], [b0, b1], seed * 7 + 5);
      const scene = planFight({ ...r, teamA: [snap(a0), snap(a1)], teamB: [snap(b0), snap(b1)] });
      const tl = buildTimeline(new Container(), scene, () => undefined, { A: null, B: null });
      tl.pause();
      tl.seek(tl.duration(), false);
      const muertos = new Set(r.log.flatMap((e) => (e.type === 'death' ? [e.id] : [])));
      // Quien celebra no lo hace encima de un caido: la foto final que se comparte.
      for (const vivo of ['A0', 'A1', 'B0', 'B1'].filter((id) => !muertos.has(id))) {
        const x = raices.get(vivo)?.x ?? 0;
        for (const muerto of muertos) {
          const cuerpo = raices.get(muerto);
          if (cuerpo === undefined || !/^[AB][01]$/.test(muerto)) continue;
          const mira = Math.sign(cuerpo.children[0]?.scale.x ?? 1);
          const a = cuerpo.x - 85 * ESCALA_ACTOR * mira;
          const b = cuerpo.x + 30 * ESCALA_ACTOR * mira;
          const [izquierda, derecha] = [Math.min(a, b), Math.max(a, b)];
          const medio = 24 * ESCALA_ACTOR;
          const encima = x + medio > izquierda + 1 && x - medio < derecha - 1;
          expect(encima, `semilla ${seed}: ${vivo} celebra encima de ${muerto}`).toBe(false);
        }
      }
      for (const lado of ['A', 'B']) {
        const [p, q] = [`${lado}0`, `${lado}1`].map((id) =>
          muertos.has(id) ? raices.get(id) : undefined,
        );
        if (p === undefined || q === undefined) continue;
        parejas++;
        expect(Math.abs(p.x - q.x), `semilla ${seed}, bando ${lado}`).toBeGreaterThanOrEqual(
          largo - 1,
        );
      }
    }
    expect(parejas).toBeGreaterThan(3);
  });

  it('quien se acerca a pegar se pinta delante del rival, y al rebobinar vuelve a su sitio', () => {
    let vistos = 0;
    for (let seed = 0; seed < 40; seed++) {
      raices.clear();
      const scene = planFight(fight(seed));
      const tl = buildTimeline(new Container(), scene, () => undefined, { A: null, B: null });
      tl.pause();
      const inicial = new Map([...raices].map(([id, r]) => [id, r.zIndex]));
      for (const beat of scene.beats) {
        for (const move of beat.moves) {
          if (move.kind !== 'lunge') continue;
          const suya = raices.get(move.id);
          const rival = raices.get(move.toward);
          if (suya === undefined || rival === undefined) continue;
          tl.seek(beat.at + 0.01, false);
          // Por detras, el arma en reposo del rival (un chuzo) le atravesaba.
          expect(suya.zIndex, `semilla ${seed}`).toBeGreaterThan(rival.zIndex);
          vistos++;
        }
      }
      tl.seek(0, false);
      for (const [id, z] of inicial) expect(raices.get(id)?.zIndex, id).toBe(z);
    }
    expect(vistos).toBeGreaterThan(50);
  });

  it('nadie anda sin moverse del sitio', () => {
    // En una contra el motor manda un `move` aunque el rival ya este encima:
    // se veia un paso entero en el sitio, o andar hacia delante retrocediendo.
    let pasos = 0;
    for (let seed = 0; seed < 60; seed++) {
      raices.clear();
      const scene = planFight(fight(seed));
      const tl = buildTimeline(new Container(), scene, () => undefined, { A: null, B: null });
      tl.pause();
      for (const beat of scene.beats) {
        for (const move of beat.moves) {
          if (move.kind !== 'pose' || move.anim !== 'walk') continue;
          const root = raices.get(move.id);
          if (root === undefined) continue;
          tl.seek(beat.at, false);
          const desde = root.x;
          tl.seek(beat.at + beat.duration, false);
          expect(
            Math.abs(root.x - desde),
            `semilla ${seed}, ${move.id} en ${beat.at.toFixed(2)}`,
          ).toBeGreaterThan(10);
          pasos++;
        }
      }
    }
    expect(pasos).toBeGreaterThan(100);
  });

  it('la contra sale de donde cae la esquiva y embiste hacia el rival', () => {
    let contras = 0;
    let muelles = 0;
    for (let seed = 0; seed < 80; seed++) {
      raices.clear();
      const scene = planFight(fight(seed));
      const tl = buildTimeline(new Container(), scene, () => undefined, { A: null, B: null });
      tl.pause();
      for (const [i, beat] of scene.beats.entries()) {
        const esquiva = beat.moves.find(
          (m): m is Pose => m.kind === 'pose' && m.anim === 'evade' && m.contra === true,
        );
        if (esquiva === undefined) continue;
        const root = raices.get(esquiva.id);
        const body = cuerpos.get(esquiva.id);
        const hips = rigs.get(esquiva.id)?.parts.get('hips');
        if (root === undefined || body === undefined || hips === undefined) continue;
        const dondeEsta = (): number => root.x + body.scale.x * hips.x;

        // Al caer, la cadera pasa su hueco a la raiz: el cuerpo no se mueve.
        const cae = beat.at + beat.duration * ESQUIVA_CAE.t;
        tl.seek(cae - 1e-4, false);
        const antes = dondeEsta();
        tl.seek(cae + 1e-4, false);
        expect(Math.abs(dondeEsta() - antes), `semilla ${seed}`).toBeLessThan(1);
        expect(hips.x).toBeCloseTo(rigs.get(esquiva.id)?.base.get('hips')?.x ?? 0, 5);

        // La embestida de la contra lo lleva hacia el rival, sin volver antes.
        const golpe = scene.beats
          .slice(i + 1)
          .find((b) => b.moves.some((m) => m.kind === 'lunge' && m.id === esquiva.id));
        if (golpe === undefined) continue;
        tl.seek(golpe.at, false);
        const desde = dondeEsta();
        tl.seek(golpe.at + golpe.duration, false);
        const avanza = (dondeEsta() - desde) * Math.sign(body.scale.x);
        // Un arma mas larga que la del rival pide distancia: recorre menos (con
        // la vara contra los punos, unos pocos px atras), pero nunca camina hacia atras.
        expect(avanza, `semilla ${seed}`).toBeGreaterThan(-8);
        if (avanza > 50) muelles++;
        contras++;
      }
    }
    expect(contras).toBeGreaterThan(5);
    // Con el mismo alcance, recorre todo lo que la esquiva le aparto.
    expect(muelles).toBeGreaterThan(0);
  });

  it('los letreros no se tapan entre ellos ni se salen de lo que se ve en un telefono', () => {
    for (const formacion of ['lados', 'delante'] as const) {
      const { zona } = ENCUADRE[formacion];
      let juntos = 0;
      let tapados = 0;
      for (let seed = 0; seed < 40; seed++) {
        flotantes.length = 0;
        const scene = planFight(fight(seed), formacion);
        buildTimeline(new Container(), scene, () => undefined, { A: null, B: null });
        // Mismo orden en que la linea de tiempo los crea: beat a beat, movimiento a movimiento.
        const letreros = scene.beats
          .flatMap((beat) =>
            beat.moves.flatMap((m) =>
              m.kind === 'float' ? [{ at: beat.at, rotulo: m.rotulo === true }] : [],
            ),
          )
          .map((l, i) => ({ ...l, ...sitioDe(flotantes[i]) }))
          .filter((l) => !l.rotulo);
        for (const [i, l] of letreros.entries()) {
          expect(l.x - l.medio, `${formacion}, semilla ${seed}`).toBeGreaterThanOrEqual(zona.izq);
          expect(l.x + l.medio, `${formacion}, semilla ${seed}`).toBeLessThanOrEqual(zona.der);
          for (const otro of letreros.slice(0, i)) {
            // Salen casi a la vez: aun no los separa lo que han subido.
            if (l.at - otro.at > 0.05) continue;
            juntos++;
            const enX = Math.abs(l.x - otro.x) < l.medio + otro.medio;
            if (enX && Math.abs(l.y - otro.y) < 30) tapados++;
          }
        }
      }
      expect(juntos, formacion).toBeGreaterThan(20);
      expect(tapados, formacion).toBe(0);
    }
  });

  it('con los bichos delante, quien pega pisa a la altura de quien recibe, y luego vuelve', () => {
    let aBichos = 0;
    for (let seed = 0; seed < 60; seed++) {
      const scene = planFight(fight(seed), 'delante');
      const tl = buildTimeline(new Container(), scene, () => undefined, { A: null, B: null });
      tl.pause();
      for (const beat of scene.beats) {
        for (const move of beat.moves) {
          if (move.kind !== 'approach' && move.kind !== 'retreat') continue;
          tl.seek(beat.at + beat.duration, false);
          const y = raices.get(move.id)?.y ?? NaN;
          if (move.kind === 'approach') {
            expect(y, `semilla ${seed}`).toBeCloseTo(raices.get(move.toward)?.y ?? NaN, 0);
            if (move.toward.includes('-pet-')) aBichos++;
          } else {
            const casa = scene.actors.find((a) => a.id === move.id)?.home.y ?? NaN;
            expect(y, `semilla ${seed}`).toBeCloseTo(casa * SIZE.height, 0);
          }
        }
      }
    }
    expect(aBichos).toBeGreaterThan(5);
  });

  it('con los bichos delante, el que cae se ve entero en un telefono', () => {
    const { zona } = ENCUADRE.delante;
    let caidos = 0;
    for (let seed = 0; seed < 60; seed++) {
      const scene = planFight(fight(seed), 'delante');
      const tl = buildTimeline(new Container(), scene, () => undefined, { A: null, B: null });
      tl.pause();
      tl.seek(tl.duration(), false);
      for (const beat of scene.beats) {
        for (const move of beat.moves) {
          if (move.kind !== 'fall' || move.id.includes('-pet-')) continue;
          // Tumbado, la cabeza queda detras de los pies: 85 unidades de dibujo.
          const haciaAtras = Math.sign(cuerpos.get(move.id)?.scale.x ?? NaN);
          const pies = raices.get(move.id)?.x ?? NaN;
          const cabeza = pies - haciaAtras * 85 * ESCALA_ACTOR;
          expect(cabeza, `semilla ${seed}`).toBeGreaterThanOrEqual(zona.izq - 1);
          expect(cabeza, `semilla ${seed}`).toBeLessThanOrEqual(zona.der + 1);
          caidos++;
        }
      }
    }
    expect(caidos).toBeGreaterThan(40);
  });

  it('al caer un peleon, sus bichos se apartan en fila y no uno encima de otro', () => {
    let filas = 0;
    for (let seed = 0; seed < 60; seed++) {
      const scene = planFight(fight(seed));
      const tl = buildTimeline(new Container(), scene, () => undefined, { A: null, B: null });
      tl.pause();
      tl.seek(tl.duration(), false);
      const caido = scene.beats
        .flatMap((b) => b.moves)
        .find((m) => m.kind === 'fall' && !m.id.includes('-pet-'));
      if (caido?.kind !== 'fall') continue;
      const pies = raices.get(caido.id)?.x ?? NaN;
      const atras = caido.id === 'A' ? -1 : 1;
      const fila = scene.actors
        .filter((a) => a.isPet && a.side === caido.id)
        .map((a) => atras * ((raices.get(a.id)?.x ?? NaN) - pies))
        // Los que quedaron al otro lado, junto al rival, no estan en la fila.
        .filter((lejos) => lejos > 0)
        .sort((a, b) => a - b);
      for (const [i, lejos] of fila.entries()) {
        // Fuera del cuerpo tumbado, que ocupa 85 unidades de dibujo hacia atras.
        expect(lejos, `semilla ${seed}`).toBeGreaterThan(85 * ESCALA_ACTOR);
        if (i === 0) continue;
        expect(lejos - (fila[i - 1] ?? NaN), `semilla ${seed}`).toBeGreaterThan(50);
        filas++;
      }
    }
    expect(filas).toBeGreaterThan(5);
  });

  it('las dos formaciones duran lo mismo: al girar el telefono se sigue por donde se iba', () => {
    for (let seed = 0; seed < 40; seed++) {
      const [a, b] = (['lados', 'delante'] as const).map((f) =>
        buildTimeline(new Container(), planFight(fight(seed), f), () => undefined, {
          A: null,
          B: null,
        }).duration(),
      );
      expect(a, `semilla ${seed}`).toBeCloseTo(b ?? NaN, 5);
    }
  });

  it('volver atras con el hilo deja la escena como estaba en ese segundo', () => {
    // El giro, por su seno y coseno: una vuelta entera es la misma pose.
    const retrato = (c: Container): string =>
      [
        [
          c.x,
          c.y,
          Math.sin(c.rotation),
          Math.cos(c.rotation),
          c.alpha,
          c.scale.x,
          c.scale.y,
          c.zIndex,
        ].map((n) => (Math.abs(n) < 5e-3 ? 0 : n).toFixed(2)),
        c.visible,
        ...c.children.map((hijo) => (c.alpha === 0 || !c.visible ? '' : retrato(hijo))),
      ].join(' ');
    for (let seed = 0; seed < 12; seed++) {
      enMano.clear();
      const stage = new Container();
      const scene = planFight(fight(seed));
      const tl = buildTimeline(stage, scene, () => undefined, { A: null, B: null });
      tl.pause();
      const estado = () =>
        [retrato(stage), ...scene.actors.map((a) => enMano.get(a.id) ?? a.weapon)].join(' ');
      const puntos = Array.from({ length: 12 }, (_, i) => ((i + 1) * tl.duration()) / 13);
      const ida = puntos.map((t) => {
        tl.time(t, true);
        return estado();
      });
      tl.progress(1);
      // De atras adelante, como quien arrastra hacia el principio.
      for (let i = puntos.length - 1; i >= 0; i--) {
        tl.time(puntos[i]!, true);
        expect(estado() === ida[i], `semilla ${seed}, segundo ${puntos[i]}`).toBe(true);
      }
      tl.kill();
    }
  });

  it('al volver al principio cada uno tiene en la mano el arma con que empezo', () => {
    let conCambios = 0;
    for (let seed = 0; seed < 80; seed++) {
      enMano.clear();
      const scene = planFight(fight(seed));
      const tl = buildTimeline(new Container(), scene, () => undefined, { A: null, B: null });
      tl.pause();
      const cambia = scene.beats.some((b) =>
        b.moves.some(
          (m) =>
            m.kind === 'weapon' ||
            m.kind === 'toss' ||
            (m.kind === 'projectile' && m.vacia === true),
        ),
      );
      if (!cambia) continue;
      conCambios++;
      // Como "Ir al final" y luego "Ver otra vez": hasta el final y de vuelta al cero.
      tl.progress(1);
      // Al final, cada uno con el arma del ultimo cambio que tuvo.
      const ultima = new Map<string, string>();
      for (const beat of scene.beats) {
        for (const m of beat.moves) {
          if (m.kind === 'weapon') ultima.set(m.id, m.weapon);
          if (m.kind === 'toss') ultima.set(m.id, 'punos');
          // Lo lanzado sale de la mano al soltarlo.
          if (m.kind === 'projectile' && m.vacia === true) ultima.set(m.from, 'punos');
        }
      }
      for (const [id, arma] of ultima) {
        if (scene.actors.find((a) => a.id === id)?.appearance === null) continue;
        expect(enMano.get(id) ?? arma, `semilla ${seed}, ${id} al final`).toBe(arma);
      }
      tl.restart();
      tl.pause();
      for (const actor of scene.actors) {
        if (actor.appearance === null) continue;
        expect(enMano.get(actor.id) ?? actor.weapon, `semilla ${seed}, ${actor.id}`).toBe(
          actor.weapon,
        );
      }
    }
    expect(conCambios).toBeGreaterThan(0);
  });

  it('al ver el combate otra vez lo lanzado se ve igual que la primera', () => {
    // Cada clase de tiro se pinta distinto (el arma que queda en el suelo, la
    // vasija que revienta, el que falla y el proyectil sin mas). Basta con verlas
    // todas unas cuantas veces: recorrer fotograma a fotograma los tiros de
    // ochenta combates se llevaba casi todo el tiempo del test, y en CI pasaba
    // del limite de 5 s.
    const clases = { queda: 0, revienta: 0, falla: 0, suelto: 0 };
    const vistas = () => Object.values(clases).every((n) => n >= 2);
    for (let seed = 0; seed < 80 && !vistas(); seed++) {
      piezas.length = 0;
      const scene = planFight(fight(seed));
      const tiros = scene.beats.filter((b) => b.moves.some((m) => m.kind === 'projectile'));
      if (tiros.length === 0) continue;
      for (const beat of tiros) {
        for (const m of beat.moves) {
          if (m.kind !== 'projectile') continue;
          if (m.falla === true) clases.falla++;
          if (m.queda === true) clases.queda++;
          else if (m.revienta === true) clases.revienta++;
          else clases.suelto++;
        }
      }
      const tl = buildTimeline(new Container(), scene, () => undefined, { A: null, B: null });
      tl.pause();
      // Fotograma a fotograma desde cada tiro, como lo pinta el ticker, hasta
      // que los cascos se han apagado.
      const pasada = () => {
        const alfas: string[] = [];
        for (const beat of tiros) {
          for (let t = beat.at; t <= beat.at + beat.duration * 6; t += 1 / 30) {
            tl.time(t);
            alfas.push(piezas.map((p) => p.alpha.toFixed(2)).join(' '));
          }
        }
        return alfas;
      };
      const primera = pasada();
      tl.restart();
      tl.pause();
      expect(pasada(), `semilla ${seed}`).toEqual(primera);
      tl.kill();
    }
    expect(clases.queda).toBeGreaterThanOrEqual(2);
    expect(clases.revienta).toBeGreaterThanOrEqual(2);
    expect(clases.falla).toBeGreaterThanOrEqual(2);
    expect(clases.suelto).toBeGreaterThanOrEqual(2);
  });

  it('al morir, el arma cae de la mano sin subir, casi sin girar, bota dos veces y queda plana', () => {
    let vistas = 0;
    for (let seed = 0; seed < 80 && vistas < 3; seed++) {
      armasSueltas.length = 0;
      const scene = planFight(fight(seed));
      const beat = scene.beats.find((b) =>
        b.moves.some((m) => m.kind === 'toss' && m.muere === true && m.rota !== true),
      );
      if (beat === undefined) continue;
      const tl = buildTimeline(new Container(), scene, () => undefined, { A: null, B: null });
      tl.pause();
      // El peleon que muere acaba el combate: su arma es la ultima que se crea.
      const arma = armasSueltas.at(-1);
      if (arma === undefined) throw new Error(`semilla ${seed}: sin arma suelta`);
      const donde = `semilla ${seed}`;
      let desde: number | null = null;
      let antes: number | null = null;
      let bajando = true;
      let botes = 0;
      for (let t = beat.at; t <= beat.at + beat.duration * 3; t += 1 / 60) {
        tl.time(t);
        if (arma.alpha === 0) continue;
        desde ??= arma.y;
        // En Pixi la y crece hacia abajo: subir es quedar por encima de la mano.
        expect(arma.y, `${donde}, t ${t.toFixed(3)}`).toBeGreaterThanOrEqual(desde - 0.01);
        // Hasta tocar el suelo por primera vez, soltada y no lanzada: casi no gira.
        if (botes === 0) expect(Math.abs(arma.rotation), donde).toBeLessThanOrEqual(0.5);
        if (antes !== null) {
          if (bajando && arma.y < antes - 0.01) {
            botes++;
            bajando = false;
          } else if (!bajando && arma.y > antes + 0.01) {
            bajando = true;
          }
        }
        antes = arma.y;
      }
      expect(desde, `${donde}: el arma no se ve`).not.toBeNull();
      expect(botes, donde).toBe(2);
      // Quieta y tumbada: a giro 0 (o media vuelta) el arma esta plana.
      const resto = Math.abs(arma.rotation) % Math.PI;
      expect(Math.min(resto, Math.PI - resto), donde).toBeLessThan(0.01);
      vistas++;
      tl.kill();
    }
    expect(vistas).toBe(3);
  });
});
