import { describe as group, expect, it } from 'vitest';
import { createBrute, growTo, mulberry32, simulate, type FightEvent } from '@camorra/engine';
import {
  finDeLaEntrada,
  PARPADEO,
  pistaDeCaras,
  planFight,
  SEGUNDOS_POR_ACCION,
  CONTRA,
  type Move,
  type Pie,
} from './fightScene.js';
import { ENCUADRE, ESCALA_ACTOR, SIZE } from './escala.js';
import { cajaMascota } from './art/parts.js';

/** Combates variados: con mascotas, de todos los niveles. */
function fight(seed: number) {
  const rng = mulberry32(seed);
  const level = (seed % 30) + 1;
  const base = growTo(createBrute(`escena-${seed}-a`), level, rng);
  const a = seed % 3 === 0 ? { ...base, pets: ['chucho', 'mastin'] } : base;
  const b = growTo(createBrute(`escena-${seed}-b`), level, rng);
  return {
    ...simulate(a, b, seed * 17 + 3),
    snapshotA: { appearance: a.appearance, slug: a.slug },
    snapshotB: { appearance: b.appearance, slug: b.slug },
  };
}

/** Todo id de combatiente al que apunta un movimiento. */
function referenced(move: Move): string[] {
  if (move.kind === 'announce') return [];
  if (move.kind === 'projectile') return [move.from, move.to];
  if (move.kind === 'approach' || move.kind === 'lunge') return [move.id, move.toward];
  return [move.id];
}

group('planFight', () => {
  it('con los bichos delante caben todos en un telefono, sin cambiar los tiempos', () => {
    const { zona, alto } = ENCUADRE.delante;
    const filas = [
      ['jabali'],
      ['chucho'],
      ['mastin', 'chucho'],
      ['jabali', 'mastin'],
      ['chucho', 'jabali', 'mastin'],
    ];
    for (const [i, pets] of filas.entries()) {
      const a = { ...createBrute(`fila-${i}-a`), pets };
      const b = { ...createBrute(`fila-${i}-b`), pets };
      const r = {
        ...simulate(a, b, i),
        snapshotA: { appearance: a.appearance, slug: a.slug },
        snapshotB: { appearance: b.appearance, slug: b.slug },
      };
      const scene = planFight(r, 'delante');
      for (const bicho of scene.actors.filter((x) => x.isPet)) {
        const caja = cajaMascota(bicho.petId ?? '');
        const x = bicho.home.x * SIZE.width;
        const [izq, der] =
          bicho.side === 'A' ? [caja.detras, caja.delante] : [caja.delante, caja.detras];
        expect(x - izq * ESCALA_ACTOR, `${pets}`).toBeGreaterThanOrEqual(zona.izq);
        expect(x + der * ESCALA_ACTOR, `${pets}`).toBeLessThanOrEqual(zona.der);
        // Cada uno en su mitad, por delante de su dueno y sin salirse por abajo.
        expect(Math.sign(x - SIZE.width / 2)).toBe(bicho.side === 'A' ? -1 : 1);
        const dueno = scene.actors.find((x) => x.id === bicho.side);
        expect(bicho.home.y).toBeGreaterThan(dueno?.home.y ?? NaN);
        expect(bicho.home.y * SIZE.height).toBeLessThan(alto);
      }
      expect(scene.beats).toEqual(planFight(r).beats);
    }
  });

  it('reproduce cualquier combate de principio a fin sin incoherencias', () => {
    for (let seed = 0; seed < 600; seed++) {
      const scene = planFight(fight(seed));
      const ids = new Set(scene.actors.map((a) => a.id));

      expect(scene.actors.length).toBeGreaterThanOrEqual(2);
      expect(scene.duration).toBeGreaterThan(0);
      expect(Number.isFinite(scene.duration)).toBe(true);

      let previous = -1;
      for (const beat of scene.beats) {
        // Los tiempos avanzan y nunca retroceden.
        expect(beat.at).toBeGreaterThanOrEqual(previous);
        previous = beat.at;
        expect(Number.isFinite(beat.at)).toBe(true);
        expect(beat.duration).toBeGreaterThanOrEqual(0);

        for (const move of beat.moves) {
          for (const id of referenced(move)) {
            if (!ids.has(id)) throw new Error(`semilla ${seed}: ${move.kind} apunta a ${id}`);
          }
        }
      }

      const last = scene.beats.at(-1);
      expect(scene.duration).toBeCloseTo((last?.at ?? 0) + (last?.duration ?? 0), 6);
    }
  }, 30_000);

  it('todo el que se planta junto al rival vuelve a casa antes del turno siguiente', () => {
    // Quien contraatacaba se quedaba donde acabo, y el siguiente que iba a por
    // el apuntaba a su casa vacia: lo cruzaba y pegaba al aire de espaldas.
    let contras = 0;
    for (let seed = 0; seed < 300; seed++) {
      const fuera = new Set<string>();
      for (const beat of planFight(fight(seed)).beats) {
        for (const move of beat.moves) {
          if (move.kind === 'pulse') expect([...fuera], `semilla ${seed}`).toEqual([]);
          // Quien pega sin moverse no tiene que volver.
          if (move.kind === 'approach' || (move.kind === 'lunge' && move.sinVuelta !== true)) {
            if (fuera.size > 0 && !fuera.has(move.id)) contras++;
            fuera.add(move.id);
          }
          if (move.kind === 'retreat') fuera.delete(move.id);
          // Un caido se queda donde cae: no tiene que volver.
          if (move.kind === 'fall') fuera.delete(move.id);
        }
      }
    }
    expect(contras).toBeGreaterThan(0);
  });

  it('el contraataque se anima una vez: sin golpe al aire antes del que pega', () => {
    // El motor manda `counter`, luego `move` y `attack`. Si el `counter` tambien
    // embestia, quien contraatacaba pegaba dos veces y solo la segunda llegaba.
    let contras = 0;
    for (let seed = 0; seed < 300; seed++) {
      const scene = planFight(fight(seed));
      for (const [i, beat] of scene.beats.entries()) {
        const contra = beat.moves.find((m) => m.kind === 'float' && m.text === '¡Contra!');
        if (contra === undefined) continue;
        contras++;
        expect(beat.moves.some((m) => m.kind === 'lunge' || m.kind === 'pose')).toBe(false);
        // El ataque llega en los beats siguientes, del mismo que contraataca: una
        // embestida, o un lanzamiento si lleva una arrojadiza (motor 8).
        const ataque = scene.beats
          .slice(i + 1, i + 4)
          .flatMap((b) => b.moves)
          .find((m) => m.kind === 'lunge' || (m.kind === 'pose' && m.anim === 'throw'));
        expect(ataque).toMatchObject({ id: contra.kind === 'float' ? contra.id : '' });
      }
    }
    expect(contras).toBeGreaterThan(0);
  });

  it('quien contraataca no anda si el rival ya se le planto delante', () => {
    // El motor manda un `move` antes de cada golpe corto, tambien en la contra,
    // cuando el rival acaba de llegar. Andar hasta la distancia del arma propia
    // era un paso entero en el sitio, o caminar hacia delante retrocediendo.
    const contra = (armaA: string, armaB: string, lanza = false) => {
      const spawn = (id: 'A' | 'B', weapon: string): FightEvent => ({
        type: 'spawn',
        id,
        name: id,
        side: id,
        isPet: false,
        hp: 10,
        maxHp: 10,
        weapon,
      });
      const llega: FightEvent[] = lanza
        ? [{ type: 'throwWeapon', id: 'A', target: 'B', weapon: armaA }]
        : [{ type: 'move', id: 'A', target: 'B' }];
      const beats = planFight({
        winner: 'B',
        seed: 1,
        snapshotA: { appearance: createBrute('uno').appearance, slug: 'uno' },
        snapshotB: { appearance: createBrute('otro').appearance, slug: 'otro' },
        log: [
          spawn('A', armaA),
          spawn('B', armaB),
          { type: 'turn', id: 'A' },
          ...llega,
          { type: 'attack', id: 'A', target: 'B', weapon: armaA },
          { type: 'evade', id: 'B' },
          { type: 'counter', id: 'B', target: 'A' },
          { type: 'move', id: 'B', target: 'A' },
          { type: 'attack', id: 'B', target: 'A', weapon: armaB },
          { type: 'hit', id: 'B', target: 'A' },
          { type: 'damage', id: 'A', amount: 3, hp: 7 },
          // Un turno mas: en el que acaba el combate nadie vuelve a su sitio.
          { type: 'turn', id: 'A' },
          { type: 'end', winner: 'B', turns: 2 },
        ],
      }).beats;
      const deB = beats.flatMap((b) => b.moves).filter((m) => 'id' in m && m.id === 'B');
      return {
        anda: deB.filter((m) => m.kind === 'pose' && m.anim === 'walk').length,
        // La esquiva no vuelve a casa: la contra parte de donde cae.
        sale: deB.some((m) => m.kind === 'pose' && m.anim === 'evade' && m.contra === true),
      };
    };

    // Mismo alcance: sale de la esquiva pegando y acaba en su sitio.
    expect(contra('punos', 'punos')).toEqual({ anda: 0, sale: true });
    // Mas alcance que quien llego: pega desde mas atras, y luego vuelve.
    expect(contra('punos', 'porra')).toEqual({ anda: 1, sale: true });
    // Un palmo menos lo cubre la embestida.
    expect(contra('porra', 'punos')).toEqual({ anda: 1, sale: true });
    // Contra un arma larga si hay trecho: se anda.
    expect(contra('chuzo', 'punos')).toEqual({ anda: 2, sale: true });
    // Si se la tiraron desde lejos, va a por el andando.
    expect(contra('cascote', 'punos', true)).toEqual({ anda: 2, sale: true });
  });

  it('cada impacto de un combo tiene su golpe, y a punos alternan las manos', () => {
    // El motor manda un `attack` y luego varios `hit`: sin esto, del segundo
    // impacto en adelante el rival acusaba golpes que nadie daba.
    let combos = 0;
    let cruzados = 0;
    for (let seed = 0; seed < 300; seed++) {
      const replay = fight(seed);
      const scene = planFight(replay);
      const poses = scene.beats.flatMap((b) =>
        b.moves.filter((m): m is Extract<Move, { kind: 'pose' }> => m.kind === 'pose'),
      );
      const golpes = poses.filter((m) => m.anim.startsWith('attack'));
      const seguidos = golpes.filter((m) => m.encadena === true);
      combos += seguidos.length;
      for (const m of seguidos) if (m.anim === 'attackCruzado') cruzados++;

      // Tantos golpes como impactos encadenados en el log. El combo de un tiro
      // es otro lanzamiento, no un golpe: se cuenta aparte.
      let esperados = 0;
      let tiros = 0;
      let impactos = 0;
      let quien = '';
      let lanza = false;
      let previo: FightEvent | null = null;
      for (const e of replay.log) {
        if (e.type === 'throwWeapon') tiros++;
        if (e.type === 'attack') {
          impactos = 0;
          quien = e.id;
          lanza = previo?.type === 'throwWeapon' && previo.id === e.id;
        } else if (e.type === 'turn') quien = '';
        else if (e.type === 'hit' && e.id === quien && ++impactos > 1) {
          if (lanza) tiros++;
          else esperados++;
        }
        if (e.type !== 'move') previo = e;
      }
      const ataquesSeguidos = seguidos.length - esperados;
      expect(ataquesSeguidos, `semilla ${seed}`).toBeGreaterThanOrEqual(0);
      expect(poses.filter((m) => m.anim === 'throw').length, `semilla ${seed}`).toBe(tiros);
      // El cruzado no abre nunca: es el "dos" del uno-dos.
      for (const m of golpes) if (m.anim === 'attackCruzado') expect(m.encadena).toBe(true);
    }
    expect(combos).toBeGreaterThan(0);
    expect(cruzados).toBeGreaterThan(0);
  });

  it('el ataque que acaba parado usa su version parada, y el que entra no', () => {
    let paradas = 0;
    for (let seed = 0; seed < 200; seed++) {
      let ataque: Extract<Move, { kind: 'pose' }> | undefined;
      for (const beat of planFight(fight(seed)).beats) {
        for (const move of beat.moves) {
          if (move.kind !== 'pose') continue;
          if (move.anim.startsWith('attack')) ataque = move;
          // Un tiro parado no tiene version parada: no cuenta el golpe anterior.
          if (move.anim === 'throw') ataque = undefined;
          if (move.anim === 'block' && ataque !== undefined) {
            expect(ataque.parada).toBe(true);
            paradas++;
          }
          if (move.anim === 'evade' && ataque !== undefined) expect(ataque.parada).toBeFalsy();
        }
      }
    }
    expect(paradas).toBeGreaterThan(0);
  });

  it('los bichos de un bando van en fila detras del suyo, del grande al pequeno', () => {
    const replay = fight(0);
    const conTres = simulate(
      { ...growTo(createBrute('fila-a'), 20, mulberry32(1)), pets: ['chucho', 'jabali', 'mastin'] },
      growTo(createBrute('fila-b'), 20, mulberry32(2)),
      5,
    );
    const scene = planFight({ ...replay, ...conTres });
    const peleon = scene.actors.find((a) => a.id === 'A');
    const bichos = scene.actors.filter((a) => a.side === 'A' && a.isPet);
    expect(bichos).toHaveLength(3);
    // Comprados en otro orden a proposito: el orden de compra no manda.
    // Desde el dueno van del grande al pequeno, para que en movil lo que se
    // salga del recorte sea lo mas barato.
    const desdeElDueno = [...bichos].sort((a, b) => b.home.x - a.home.x).map((b) => b.petId);
    expect(desdeElDueno).toEqual(['jabali', 'mastin', 'chucho']);
    bichos.sort((a, b) => b.home.x - a.home.x);
    let anterior = peleon?.home.x ?? 0;
    let hondo = 1;
    for (const bicho of bichos) {
      // A mira a la derecha: cada bicho, mas a la izquierda que el anterior y
      // con al menos 50 px entre centros: montados a medias, no apilados.
      expect((anterior - bicho.home.x) * 1440).toBeGreaterThan(50);
      // Y un paso mas al fondo: el grande tapa por delante a los pequenos.
      expect(bicho.home.y).toBeLessThan(hondo);
      anterior = bicho.home.x;
      hondo = bicho.home.y;
    }
  });

  it('la entrada acaba antes del cartel de apertura, y ahi se puede pausar', () => {
    for (let seed = 0; seed < 50; seed++) {
      const scene = planFight(fight(seed));
      const fin = finDeLaEntrada(scene);
      expect(fin).toBeGreaterThan(0);
      for (const beat of scene.beats) {
        if (beat.moves.some((m) => m.kind === 'appear')) {
          expect(beat.at + beat.duration).toBeLessThanOrEqual(fin + 1e-9);
        }
      }
    }
  });

  it('todas las posiciones caen dentro del lienzo', () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const actor of planFight(fight(seed)).actors) {
        expect(actor.home.x).toBeGreaterThan(0);
        expect(actor.home.x).toBeLessThan(1);
        expect(actor.home.y).toBeGreaterThan(0);
        expect(actor.home.y).toBeLessThan(1);
        expect(actor.maxHp).toBeGreaterThan(0);
      }
    }
  });

  it('los 18 tipos de evento tienen animacion', () => {
    const vistos = new Set<FightEvent['type']>();
    const animados = new Set<FightEvent['type']>();

    for (let seed = 0; seed < 600; seed++) {
      const result = fight(seed);
      for (const event of result.log as FightEvent[]) vistos.add(event.type);

      const scene = planFight(result);
      // `start` no pinta nada y es correcto: no genera beat.
      const conMoves = scene.beats.filter((b) => b.moves.length > 0).length;
      expect(conMoves).toBe(scene.beats.length);
    }

    // Cada tipo que aparece en algun combate debe producir movimiento.
    for (const type of vistos) {
      if (type === 'start') continue;
      const scene = planFight({
        winner: 'A',
        seed: 1234,
        snapshotA: { appearance: createBrute('uno de prueba').appearance, slug: 'uno-de-prueba' },
        snapshotB: { appearance: createBrute('otro de prueba').appearance, slug: 'otro-de-prueba' },
        log: [
          {
            type: 'spawn',
            id: 'A',
            name: 'A',
            side: 'A',
            isPet: false,
            hp: 10,
            maxHp: 10,
            weapon: 'punos',
          },
          {
            type: 'spawn',
            id: 'B',
            name: 'B',
            side: 'B',
            isPet: false,
            hp: 10,
            maxHp: 10,
            weapon: 'punos',
          },
          muestra(type),
        ],
      });
      const ultimo = scene.beats.at(-1);
      if ((ultimo?.moves.length ?? 0) === 0) throw new Error(`${type} no anima nada`);
      animados.add(type);
    }

    expect(vistos.size).toBe(18);
    expect(animados.size).toBe(17);
  }, 30_000);

  it('el golpe de Desjarrete es una patada, y en las repeticiones de antes, el arma', () => {
    // Motor 8: tras la mana, un `attack` a punos aunque la mano siga con la chaira.
    const golpeDe = (arma: string) => {
      const scene = planFight({
        winner: 'A',
        seed: 1,
        snapshotA: { appearance: createBrute('uno').appearance, slug: 'uno' },
        snapshotB: { appearance: createBrute('otro').appearance, slug: 'otro' },
        log: [
          {
            type: 'spawn',
            id: 'A',
            name: 'A',
            side: 'A',
            isPet: false,
            hp: 30,
            maxHp: 30,
            weapon: 'chaira',
          },
          {
            type: 'spawn',
            id: 'B',
            name: 'B',
            side: 'B',
            isPet: false,
            hp: 30,
            maxHp: 30,
            weapon: 'chaira',
          },
          { type: 'turn', id: 'A' },
          { type: 'skill', id: 'A', skill: 'desjarrete' },
          { type: 'disarm', id: 'A', target: 'B', weapon: 'chaira' },
          { type: 'move', id: 'A', target: 'B' },
          { type: 'attack', id: 'A', target: 'B', weapon: arma },
          { type: 'hit', id: 'A', target: 'B' },
          { type: 'damage', id: 'B', amount: 5, hp: 25 },
          { type: 'turn', id: 'A' },
          { type: 'attack', id: 'A', target: 'B', weapon: 'chaira' },
          { type: 'hit', id: 'A', target: 'B' },
          { type: 'damage', id: 'B', amount: 5, hp: 20 },
        ],
      });
      return scene.beats
        .flatMap((b) => b.moves)
        .filter((m): m is Extract<Move, { kind: 'pose' }> => m.kind === 'pose')
        .filter((m) => m.id === 'A' && m.anim.startsWith('attack'))
        .map((m) => m.anim);
    };
    // El siguiente golpe ya es con la chaira: la patada es solo la de la mana.
    expect(golpeDe('punos')).toEqual(['attackPatada', 'attackRapida']);
    expect(golpeDe('chaira')).toEqual(['attackRapida', 'attackRapida']);
  });

  it('weaponLost deja al peleon a punos, y si se rompe saltan los trozos', () => {
    const escena = (reason: 'rota' | 'agotada' | 'soltada', weapon: string) =>
      planFight({
        winner: 'A',
        seed: 1,
        snapshotA: { appearance: createBrute('uno').appearance, slug: 'uno' },
        snapshotB: { appearance: createBrute('otro').appearance, slug: 'otro' },
        log: [
          {
            type: 'spawn',
            id: 'A',
            name: 'A',
            side: 'A',
            isPet: false,
            hp: 10,
            maxHp: 10,
            weapon,
          },
          {
            type: 'spawn',
            id: 'B',
            name: 'B',
            side: 'B',
            isPet: false,
            hp: 10,
            maxHp: 10,
            weapon: 'punos',
          },
          { type: 'weaponLost', id: 'A', weapon, reason },
        ],
      }).beats.flatMap((b) => b.moves);

    const rota = escena('rota', 'banqueta');
    expect(rota).toContainEqual({ kind: 'weapon', id: 'A', weapon: 'punos' });
    expect(rota).toContainEqual(
      expect.objectContaining({ kind: 'toss', id: 'A', weapon: 'banqueta', rota: true }),
    );
    // Soltada cae entera: ni trozos ni «¡Crac!».
    const soltada = escena('soltada', 'verduguillo');
    expect(soltada).toContainEqual({ kind: 'toss', id: 'A', weapon: 'verduguillo' });
    expect(soltada.some((m) => m.kind === 'float' && m.text === '¡Crac!')).toBe(false);
    const agotada = escena('agotada', 'cuchillos');
    expect(agotada).toContainEqual({ kind: 'weapon', id: 'A', weapon: 'punos' });
    expect(agotada.some((m) => m.kind === 'toss')).toBe(false);
  });

  // Antes los trozos tenian beat propio, despues del golpe: el arma se partia en
  // la mano con el brazo ya de vuelta, no contra el rival.
  it('el arma se rompe en el contacto: los trozos van en el beat del golpe o la parada', () => {
    const beats = (contacto: FightEvent[]) =>
      planFight({
        winner: 'A',
        seed: 1,
        snapshotA: { appearance: createBrute('uno').appearance, slug: 'uno' },
        snapshotB: { appearance: createBrute('otro').appearance, slug: 'otro' },
        log: [
          {
            type: 'spawn',
            id: 'A',
            name: 'A',
            side: 'A',
            isPet: false,
            hp: 10,
            maxHp: 10,
            weapon: 'banqueta',
          },
          {
            type: 'spawn',
            id: 'B',
            name: 'B',
            side: 'B',
            isPet: false,
            hp: 10,
            maxHp: 10,
            weapon: 'punos',
          },
          { type: 'turn', id: 'A' },
          { type: 'attack', id: 'A', target: 'B', weapon: 'banqueta' },
          ...contacto,
          { type: 'weaponLost', id: 'A', weapon: 'banqueta', reason: 'rota' },
        ],
      }).beats;
    const golpe: FightEvent[] = [
      { type: 'hit', id: 'A', target: 'B' },
      { type: 'damage', id: 'B', amount: 3, hp: 7 },
    ];
    const casos: [string, FightEvent[]][] = [
      ['golpe', golpe],
      ['golpe y maña', [...golpe, { type: 'skill', id: 'B', skill: 'resuello' }]],
      ['parada', [{ type: 'block', id: 'B' }]],
    ];
    for (const [nombre, contacto] of casos) {
      const todos = beats(contacto);
      const enContacto = todos.find((b) => b.moves.some((m) => m.kind === 'impact'));
      expect(enContacto?.moves, nombre).toContainEqual(
        expect.objectContaining({ kind: 'toss', id: 'A', weapon: 'banqueta', rota: true }),
      );
      expect(
        enContacto?.moves.some((m) => m.kind === 'float' && m.text === '¡Crac!'),
        nombre,
      ).toBe(true);
      // El beat de la rotura se queda por su leyenda y su pausa, sin trozos.
      const rotura = [...todos].reverse().find((b) => b.pie?.narracion.at(-1)?.includes('rompe'));
      expect(rotura?.moves, nombre).toEqual([{ kind: 'face', id: 'A', cara: 'dolor' }]);
    }
  });

  // Brazo de Fragua y Pies Ligeros se anuncian entre el golpe y el impacto. Con
  // beat propio, el impacto llegaba tarde: el golpe (o el proyectil) ya habia
  // llegado y el rival lo acusaba un tercio de segundo despues.
  it('la mana del golpe no retrasa el impacto: se anuncia en el mismo golpe', () => {
    const spawn = (id: 'A' | 'B', weapon: string): FightEvent => ({
      type: 'spawn',
      id,
      name: id,
      side: id,
      isPet: false,
      hp: 50,
      maxHp: 50,
      weapon,
    });
    const casos: [string, FightEvent[]][] = [
      ['de cerca', [{ type: 'attack', id: 'A', target: 'B', weapon: 'punos' }]],
      [
        'lanzado',
        [
          { type: 'throwWeapon', id: 'A', target: 'B', weapon: 'cascote' },
          { type: 'attack', id: 'A', target: 'B', weapon: 'cascote' },
        ],
      ],
    ];
    for (const [nombre, golpe] of casos) {
      const { beats } = planFight({
        winner: 'A',
        seed: 1,
        snapshotA: { appearance: createBrute('uno').appearance, slug: 'uno' },
        snapshotB: { appearance: createBrute('otro').appearance, slug: 'otro' },
        log: [
          spawn('A', golpe.length > 1 ? 'cascote' : 'punos'),
          spawn('B', 'punos'),
          { type: 'turn', id: 'A' },
          ...golpe,
          { type: 'skill', id: 'A', skill: 'brazo-de-fragua' },
          { type: 'hit', id: 'A', target: 'B' },
          { type: 'damage', id: 'B', amount: 9, hp: 41 },
        ],
      });
      const i = beats.findIndex((b) =>
        b.moves.some(
          (m) => m.kind === 'projectile' || (m.kind === 'pose' && m.anim.startsWith('attack')),
        ),
      );
      const golpeBeat = beats[i];
      expect(golpeBeat?.moves, nombre).toContainEqual(
        expect.objectContaining({ kind: 'float', id: 'A', text: '¡Brazo de Fragua!' }),
      );
      expect(
        beats[i + 1]?.moves.some((m) => m.kind === 'impact'),
        nombre,
      ).toBe(true);
      // La frase de la mana sigue en la narracion y en la linea visible.
      const pie = beats[i + 1]?.pie;
      expect(
        pie?.narracion.some((f) => f.includes('primer golpe')),
        nombre,
      ).toBe(true);
      expect(
        pie?.linea.some((l) => l.texto.includes('primer golpe')),
        nombre,
      ).toBe(true);
    }
  });

  // Los trozos varian de una rotura a otra, pero la misma pelea se ve igual.
  it('cada rotura lleva su semilla, y la misma pelea repite las mismas', () => {
    const semillas = (seed: number) =>
      planFight({ ...fight(seed), seed })
        .beats.flatMap((b) => b.moves)
        .flatMap((m) => (m.kind === 'toss' && m.rota === true ? [m.semilla] : []));
    let vistas = 0;
    for (let seed = 0; seed < 200; seed++) {
      const una = semillas(seed);
      expect(semillas(seed)).toEqual(una);
      expect(new Set(una).size).toBe(una.length);
      for (const s of una) expect(typeof s).toBe('number');
      vistas += una.length;
    }
    expect(vistas).toBeGreaterThan(0);
  });

  // El rig se monta con `actor.weapon` antes del primer fotograma: si el plan lo
  // pisa con el arma del final, quien la rompe sale con las manos vacias.
  it('cada actor empieza con el arma con la que aparece, aunque la pierda o saque otra', () => {
    for (let seed = 0; seed < 300; seed++) {
      const result = fight(seed);
      const spawns = (result.log as FightEvent[]).filter((e) => e.type === 'spawn');
      const scene = planFight(result);
      for (const spawn of spawns) {
        expect(scene.actors.find((a) => a.id === spawn.id)?.weapon).toBe(spawn.weapon);
      }
    }
  });

  it('la botija revienta en el rival: sin trozos en la mano de quien la tira', () => {
    const moves = planFight({
      winner: 'A',
      seed: 1,
      snapshotA: { appearance: createBrute('uno').appearance, slug: 'uno' },
      snapshotB: { appearance: createBrute('otro').appearance, slug: 'otro' },
      log: [
        {
          type: 'spawn',
          id: 'A',
          name: 'A',
          side: 'A',
          isPet: false,
          hp: 10,
          maxHp: 10,
          weapon: 'botija',
        },
        {
          type: 'spawn',
          id: 'B',
          name: 'B',
          side: 'B',
          isPet: false,
          hp: 10,
          maxHp: 10,
          weapon: 'punos',
        },
        { type: 'turn', id: 'A' },
        { type: 'throwWeapon', id: 'A', target: 'B', weapon: 'botija' },
        { type: 'attack', id: 'A', target: 'B', weapon: 'botija' },
        { type: 'evade', id: 'B' },
        { type: 'weaponLost', id: 'A', weapon: 'botija', reason: 'rota' },
      ],
    }).beats.flatMap((b) => b.moves);

    expect(moves.filter((m) => m.kind === 'toss')).toEqual([]);
    const crac = moves.find((m) => m.kind === 'float' && m.text === '¡Crac!');
    expect(crac).toMatchObject({ id: 'B' });
  });

  it('lanzar es solo el tiro: no se acerca ni pega despues, y si lo esquivan pasa de largo', () => {
    const spawn = (id: 'A' | 'B', weapon: string): FightEvent => ({
      type: 'spawn',
      id,
      name: id,
      side: id,
      isPet: false,
      hp: 10,
      maxHp: 10,
      weapon,
    });
    const plan = (resultado: FightEvent[]): Move[] =>
      planFight({
        winner: 'A',
        seed: 1,
        snapshotA: { appearance: createBrute('uno').appearance, slug: 'uno' },
        snapshotB: { appearance: createBrute('otro').appearance, slug: 'otro' },
        log: [
          spawn('A', 'cascote'),
          spawn('B', 'punos'),
          { type: 'turn', id: 'A' },
          { type: 'throwWeapon', id: 'A', target: 'B', weapon: 'cascote' },
          { type: 'move', id: 'A', target: 'B' },
          { type: 'attack', id: 'A', target: 'B', weapon: 'cascote' },
          ...resultado,
        ],
      }).beats.flatMap((b) => b.moves);

    const acierta = plan([
      { type: 'hit', id: 'A', target: 'B' },
      { type: 'damage', id: 'B', amount: 3, hp: 7 },
      { type: 'hit', id: 'A', target: 'B' },
      { type: 'damage', id: 'B', amount: 2, hp: 5 },
    ]);
    const deA = acierta.filter((m) => 'id' in m && m.id === 'A');
    expect(
      deA.filter((m) => m.kind === 'lunge' || m.kind === 'approach' || m.kind === 'retreat'),
    ).toEqual([]);
    expect(deA.filter((m) => m.kind === 'pose' && m.anim.startsWith('attack'))).toEqual([]);
    // El segundo impacto del combo es otro tiro.
    expect(deA.filter((m) => m.kind === 'pose' && m.anim === 'throw')).toHaveLength(2);
    expect(acierta.filter((m) => m.kind === 'projectile' && m.falla === true)).toEqual([]);

    const falla = plan([{ type: 'evade', id: 'B' }]);
    expect(falla.find((m) => m.kind === 'projectile')).toMatchObject({ falla: true });
  });

  it('la hachuela vacia la mano y se queda en el suelo; un cascote con tiros sigue en la mano', () => {
    const spawn = (id: 'A' | 'B', weapon: string): FightEvent => ({
      type: 'spawn',
      id,
      name: id,
      side: id,
      isPet: false,
      hp: 10,
      maxHp: 10,
      weapon,
    });
    const tiro = (weapon: string) =>
      planFight({
        winner: 'A',
        seed: 1,
        snapshotA: { appearance: createBrute('uno').appearance, slug: 'uno' },
        snapshotB: { appearance: createBrute('otro').appearance, slug: 'otro' },
        log: [
          spawn('A', weapon),
          spawn('B', 'punos'),
          { type: 'turn', id: 'A' },
          { type: 'throwWeapon', id: 'A', target: 'B', weapon },
          { type: 'attack', id: 'A', target: 'B', weapon },
          { type: 'hit', id: 'A', target: 'B' },
          { type: 'damage', id: 'B', amount: 9, hp: 1 },
        ],
      })
        .beats.flatMap((b) => b.moves)
        .filter((m) => m.kind === 'projectile' || m.kind === 'weapon');

    expect(tiro('hachuela')).toEqual([
      expect.objectContaining({ kind: 'projectile', vacia: true, queda: true }),
    ]);
    expect(tiro('cascote')).toEqual([
      expect.objectContaining({ kind: 'projectile', vacia: false, queda: false, revienta: false }),
    ]);
    expect(tiro('botija')).toEqual([
      expect.objectContaining({ kind: 'projectile', vacia: true, queda: false, revienta: true }),
    ]);
  });

  it('quien muere de una contra se queda tendido: no vuelve andando a su sitio', () => {
    const spawn = (id: 'A' | 'B'): FightEvent => ({
      type: 'spawn',
      id,
      name: id,
      side: id,
      isPet: false,
      hp: 10,
      maxHp: 10,
      weapon: 'punos',
    });
    const beats = planFight({
      winner: 'B',
      seed: 1,
      snapshotA: { appearance: createBrute('uno').appearance, slug: 'uno' },
      snapshotB: { appearance: createBrute('otro').appearance, slug: 'otro' },
      log: [
        spawn('A'),
        spawn('B'),
        { type: 'turn', id: 'A' },
        // Un arma larga: quien contraataca a punos tiene que acercarse.
        { type: 'drawWeapon', id: 'A', weapon: 'chuzo' },
        { type: 'attack', id: 'A', target: 'B', weapon: 'chuzo' },
        { type: 'evade', id: 'B' },
        { type: 'counter', id: 'B', target: 'A' },
        { type: 'move', id: 'B', target: 'A' },
        { type: 'attack', id: 'B', target: 'A', weapon: 'punos' },
        { type: 'hit', id: 'B', target: 'A' },
        { type: 'damage', id: 'A', amount: 10, hp: 0 },
        { type: 'death', id: 'A' },
        { type: 'end', winner: 'B', turns: 1 },
      ],
    }).beats;

    const moves = beats.flatMap((b) => b.moves);
    const caida = moves.findIndex((m) => m.kind === 'fall' && m.id === 'A');
    expect(caida).toBeGreaterThan(-1);
    const despues = moves.slice(caida + 1).filter((m) => 'id' in m && m.id === 'A');
    expect(despues.filter((m) => m.kind === 'retreat' || m.kind === 'pose')).toEqual([]);
    // Quien contraataco tampoco: es el ultimo turno, y el ganador celebra
    // donde dio el golpe, junto al caido.
    expect(moves.slice(caida + 1).filter((m) => m.kind === 'retreat')).toEqual([]);
  });

  it('al morir suelta el arma que lleva en la mano, y a punos no suelta nada', () => {
    const muerte = (arma: string): Move[] => {
      const spawn = (id: 'A' | 'B', weapon: string): FightEvent => ({
        type: 'spawn',
        id,
        name: id,
        side: id,
        isPet: false,
        hp: 10,
        maxHp: 10,
        weapon,
      });
      return planFight({
        winner: 'B',
        seed: 1,
        snapshotA: { appearance: createBrute('uno').appearance, slug: 'uno' },
        snapshotB: { appearance: createBrute('otro').appearance, slug: 'otro' },
        log: [
          spawn('A', 'punos'),
          spawn('B', 'punos'),
          { type: 'drawWeapon', id: 'A', weapon: arma },
          { type: 'turn', id: 'B' },
          { type: 'move', id: 'B', target: 'A' },
          { type: 'attack', id: 'B', target: 'A', weapon: 'punos' },
          { type: 'hit', id: 'B', target: 'A' },
          { type: 'damage', id: 'A', amount: 10, hp: 0 },
          { type: 'death', id: 'A' },
          { type: 'end', winner: 'B', turns: 1 },
        ],
      }).beats.flatMap((b) => b.moves);
    };

    expect(muerte('chaira')).toContainEqual({
      kind: 'toss',
      id: 'A',
      weapon: 'chaira',
      muere: true,
    });
    expect(muerte('punos').filter((m) => m.kind === 'toss')).toEqual([]);
  });

  it('cada accion de un peleon dura lo mismo', () => {
    // El ritmo es lo que hace que un combate se siga con la vista. Antes cada
    // evento traia su duracion y un turno podia durar 0,32 s o 2,0 s.
    for (let seed = 0; seed < 120; seed++) {
      const replay = fight(seed);
      const scene = planFight(replay);

      // Un turno empieza con su latido; el hueco hasta el siguiente es su duracion.
      const inicios = scene.beats
        .filter((b) => b.moves.some((m) => m.kind === 'pulse'))
        .map((b) => b.at);
      // Un segundo por ataque del turno (la tanda del Seguidilla cuenta entera y
      // cada contraataque, `CONTRA`), y uno si no ataca nadie: sacar un arma, beber.
      const turnos: number[] = [];
      for (const e of replay.log) {
        if (e.type === 'turn') turnos.push(0);
        else if (e.type === 'attack') turnos.push((turnos.pop() ?? 0) + 1);
        else if (e.type === 'counter') turnos.push((turnos.pop() ?? 0) - (1 - CONTRA));
      }

      for (let i = 1; i < inicios.length; i++) {
        const dura = (inicios[i] ?? 0) - (inicios[i - 1] ?? 0);
        const acciones = Math.max(1, turnos[i - 1] ?? 0);
        const valido = Math.abs(dura - SEGUNDOS_POR_ACCION * acciones) < 1e-6;
        // Si alguien cae, la caida se suma al turno: dura mas, nunca menos.
        const cae = scene.beats.some(
          (b) =>
            b.at >= (inicios[i - 1] ?? 0) &&
            b.at < (inicios[i] ?? 0) &&
            b.moves.some((m) => m.kind === 'fall'),
        );
        if (!valido && !(cae && dura > SEGUNDOS_POR_ACCION))
          throw new Error(`semilla ${seed}: una accion duro ${dura.toFixed(3)} s`);
      }
    }
  });

  it('el golpe que remata no va mas rapido que los demas', () => {
    // La caida pesa mucho: si salia del segundo del turno, la carrera del
    // ultimo ataque se comprimia y parecia un dash.
    const spawn = (id: 'A' | 'B'): FightEvent => ({
      type: 'spawn',
      id,
      name: id,
      side: id,
      isPet: false,
      hp: 10,
      maxHp: 10,
      weapon: 'punos',
    });
    const golpe = (hp: number): FightEvent[] => [
      { type: 'turn', id: 'A' },
      { type: 'move', id: 'A', target: 'B' },
      { type: 'attack', id: 'A', target: 'B', weapon: 'punos' },
      { type: 'hit', id: 'A', target: 'B' },
      { type: 'damage', id: 'B', amount: 5, hp },
    ];
    const { beats } = planFight({
      winner: 'A',
      seed: 1,
      snapshotA: { appearance: createBrute('uno').appearance, slug: 'uno' },
      snapshotB: { appearance: createBrute('otro').appearance, slug: 'otro' },
      log: [
        spawn('A'),
        spawn('B'),
        ...golpe(5),
        ...golpe(0),
        { type: 'death', id: 'B' },
        { type: 'end', winner: 'A', turns: 2 },
      ],
    });

    const carreras = beats.filter((b) => b.moves.some((m) => m.kind === 'approach'));
    expect(carreras).toHaveLength(2);
    expect(carreras[1]?.duration).toBeCloseTo(carreras[0]?.duration ?? 0, 6);
  });

  it('el golpe que tumba a un bicho a mitad de combate tampoco se acelera', () => {
    // Igual que el que remata: la caida del bicho se suma a su turno en vez de
    // comprimir la carrera, el golpe y la retirada de quien le pega.
    const spawn = (id: string, side: 'A' | 'B', isPet: boolean): FightEvent => ({
      type: 'spawn',
      id,
      name: id,
      side,
      isPet,
      hp: 10,
      maxHp: 10,
      weapon: isPet ? 'pet:chucho' : 'punos',
    });
    const golpe = (target: string, hp: number): FightEvent[] => [
      { type: 'turn', id: 'A' },
      { type: 'move', id: 'A', target },
      { type: 'attack', id: 'A', target, weapon: 'punos' },
      { type: 'hit', id: 'A', target },
      { type: 'damage', id: target, amount: 5, hp },
    ];
    const { beats } = planFight({
      winner: 'A',
      seed: 1,
      snapshotA: { appearance: createBrute('uno').appearance, slug: 'uno' },
      snapshotB: { appearance: createBrute('otro').appearance, slug: 'otro' },
      log: [
        spawn('A', 'A', false),
        spawn('B', 'B', false),
        spawn('B-pet-0', 'B', true),
        ...golpe('B-pet-0', 5),
        ...golpe('B-pet-0', 0),
        { type: 'death', id: 'B-pet-0' },
        ...golpe('B', 5),
        { type: 'end', winner: 'A', turns: 3 },
      ],
    });

    const carreras = beats.filter((b) => b.moves.some((m) => m.kind === 'approach'));
    expect(carreras).toHaveLength(3);
    expect(carreras[1]?.duration).toBeCloseTo(carreras[0]?.duration ?? 0, 6);
  });

  it('el pie de escena usa nombres y no ids', () => {
    const scene = planFight(fight(3));
    const textos = scene.beats.flatMap((b) =>
      b.pie === null ? [] : [...b.pie.linea.map((f) => f.texto), ...b.pie.narracion],
    );

    expect(textos.length).toBeGreaterThan(0);
    for (const texto of textos) {
      expect(texto).not.toMatch(/\b[AB]-pet-\d\b/);
    }
  });

  it('la linea del pie solo crece dentro de una accion: nada se borra antes de tiempo', () => {
    for (let seed = 0; seed < 300; seed++) {
      let previo: Pie | null = null;
      for (const beat of planFight(fight(seed)).beats) {
        const pie = beat.pie;
        if (pie === null) continue;
        if (previo !== null && previo.accion === pie.accion) {
          expect(pie.linea.slice(0, previo.linea.length)).toEqual(previo.linea);
          expect(pie.narracion.slice(0, previo.narracion.length)).toEqual(previo.narracion);
        }
        previo = pie;
      }
    }
  });

  it('la linea no repite lo que el lienzo ya ensena; la narracion lo cuenta todo', () => {
    for (let seed = 0; seed < 100; seed++) {
      const pies = planFight(fight(seed)).beats.flatMap((b) => (b.pie === null ? [] : [b.pie]));
      const linea = pies.flatMap((p) => p.linea.map((f) => f.texto));
      const narracion = pies.flatMap((p) => p.narracion);

      // Dano, esquivas, paradas, golpes, armas que salen y caidas ya se ven.
      for (const frase of linea) {
        expect(frase).not.toMatch(
          /encaja|se aparta|para el golpe|ataca|responde|echa mano|lanza|se desploma/,
        );
      }
      expect(narracion.some((f) => f.includes('recibe'))).toBe(true);
    }
  });

  it('la linea no nombra a ningun peleon: cada frase sale del lado de quien la hace', () => {
    // Los peleones de `fight` se llaman escena-<semilla>-a y escena-<semilla>-b.
    const peleon = /escena-\d+-[ab]\b/;
    const lados = new Set<string>();
    for (let seed = 0; seed < 150; seed++) {
      const pies = planFight(fight(seed)).beats.flatMap((b) => (b.pie === null ? [] : [b.pie]));
      for (const frase of pies.flatMap((p) => p.linea)) {
        expect(frase.texto).not.toMatch(peleon);
        lados.add(frase.lado);
      }
      expect(pies.flatMap((p) => p.narracion).some((f) => peleon.test(f))).toBe(true);
    }
    expect(lados).toEqual(new Set(['A', 'B']));
  });

  it('la linea es de su accion: la siguiente la vacia aunque no traiga frase', () => {
    let vaciadas = 0;
    for (let seed = 0; seed < 150; seed++) {
      let previo: Pie | null = null;
      for (const beat of planFight(fight(seed)).beats) {
        const pie = beat.pie;
        if (pie === null) continue;
        const cierre = pie.narracion.at(-1)?.startsWith('Se acabó') === true;
        if (previo !== null && previo.accion !== pie.accion && !cierre && previo.linea.length > 0) {
          // Lo primero de una accion nueva nunca arrastra las frases de la anterior.
          expect(pie.linea.some((f) => previo?.linea.includes(f))).toBe(false);
          vaciadas++;
        }
        previo = pie;
      }
    }
    expect(vaciadas).toBeGreaterThan(0);
  });

  it('el nombre del arma flota bajo quien la usa, solo la primera vez', () => {
    let rotulos = 0;
    for (let seed = 0; seed < 150; seed++) {
      const vistos = new Set<string>();
      for (const beat of planFight(fight(seed)).beats) {
        for (const m of beat.moves) {
          if (m.kind !== 'float' || m.rotulo !== true) continue;
          const clave = `${m.id}:${m.text}`;
          expect(vistos.has(clave)).toBe(false);
          vistos.add(clave);
          rotulos++;
        }
      }
    }
    expect(rotulos).toBeGreaterThan(0);
  });

  it('el final no tapa la ultima accion: la linea se queda y la narracion lo suma', () => {
    for (let seed = 0; seed < 300; seed++) {
      const pies = planFight(fight(seed)).beats.flatMap((b) => (b.pie === null ? [] : [b.pie]));
      const ultimo = pies.at(-1);
      // El ultimo pie de la ultima accion de verdad, antes del cierre.
      const accion = pies.filter((p) => !p.narracion.at(-1)?.startsWith('Se acabó')).at(-1);

      expect(ultimo?.narracion.at(-1)).toMatch(/^Se acabó en \d+ turnos\.$/);
      expect(ultimo?.linea).toEqual(accion?.linea);
      expect(ultimo?.linea.map((f) => f.texto).join(' ')).not.toMatch(/Se acabó/);
      // Misma accion: el lector de pantalla oye "Se acabó" como una frase mas.
      expect(ultimo?.accion).toBe(accion?.accion);
    }
  });

  it('la esquiva y la parada se ven sobre quien las hace, como el dano', () => {
    const letreros = new Set<string>();
    for (let seed = 0; seed < 50; seed++) {
      for (const beat of planFight(fight(seed)).beats) {
        for (const m of beat.moves) if (m.kind === 'float') letreros.add(m.text);
      }
    }
    expect(letreros).toContain('¡Esquiva!');
    expect(letreros).toContain('¡Parada!');
  });

  it('la linea visible dura lo que una accion, no lo que un evento', () => {
    const duraciones: number[] = [];
    for (let seed = 0; seed < 300; seed++) {
      let texto: string | null = null;
      let desde = 0;
      for (const beat of planFight(fight(seed)).beats) {
        if (beat.pie === null) continue;
        const nuevo = beat.pie.linea.map((f) => f.texto).join(' ');
        if (nuevo === texto) continue;
        // Lo que crece no se pierde de vista: solo cuenta lo que se reemplaza.
        const crece = texto !== null && nuevo.startsWith(texto);
        if (texto !== null && !crece) duraciones.push(beat.at - desde);
        if (!crece) desde = beat.at;
        texto = nuevo;
      }
    }
    duraciones.sort((x, y) => x - y);
    // Antes la mediana era 0,36 s: un golpe con su dano y el siguiente en la misma accion.
    expect(duraciones[Math.floor(duraciones.length / 2)]).toBeGreaterThanOrEqual(
      SEGUNDOS_POR_ACCION * 0.9,
    );
  });
});

group('pistaDeCaras', () => {
  it('ordenada, solo para peleones, y acaba en KO para el que cae y en risa para el que gana', () => {
    for (let seed = 0; seed < 200; seed++) {
      const scene = planFight(fight(seed));
      const pistas = pistaDeCaras(scene);
      const peleones = scene.actors.filter((a) => a.appearance !== null);
      expect([...pistas.keys()].sort()).toEqual(peleones.map((a) => a.id).sort());

      for (const [id, cambios] of pistas) {
        for (let i = 1; i < cambios.length; i++) {
          expect(cambios[i]?.at ?? 0).toBeGreaterThanOrEqual(cambios[i - 1]?.at ?? 0);
        }
        const final = cambios.at(-1)?.cara;
        const muere = scene.beats.some((b) =>
          b.moves.some((m) => m.kind === 'face' && m.id === id && m.cara === 'derrotado'),
        );
        expect(final).toBe(muere ? 'derrotado' : 'alegria');
      }
    }
  });

  it('parpadea en los ratos tranquilos, cada pocos segundos y nunca encima de un gesto', () => {
    const scene = planFight(fight(7));
    for (const cambios of pistaDeCaras(scene).values()) {
      const parpadeos = cambios.filter((c) => c.cara === 'parpadeo');
      expect(parpadeos.length).toBeGreaterThan(0);
      for (const p of parpadeos) {
        const i = cambios.indexOf(p);
        // Lo que viene justo despues de cerrar los ojos es abrirlos, a su hora.
        expect(cambios[i + 1]).toEqual({ at: p.at + PARPADEO, cara: 'neutral' });
        // Se cierran desde la cara tranquila o al soltar un gesto, nunca a otro parpadeo.
        expect(cambios[i - 1]?.cara).not.toBe('parpadeo');
      }
      for (let i = 1; i < parpadeos.length; i++) {
        expect((parpadeos[i]?.at ?? 0) - (parpadeos[i - 1]?.at ?? 0)).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('el parpadeo deja aire antes de un gesto: nada de cerrar, abrir y > < seguidos', () => {
    for (let seed = 0; seed < 60; seed++) {
      for (const cambios of pistaDeCaras(planFight(fight(seed))).values()) {
        for (const [i, c] of cambios.entries()) {
          if (c.cara !== 'parpadeo') continue;
          const gesto = cambios
            .slice(i + 2)
            .find((d) => d.cara !== 'neutral' && d.cara !== 'parpadeo');
          if (gesto !== undefined)
            expect(gesto.at - (c.at + PARPADEO)).toBeGreaterThanOrEqual(0.35 - 1e-9);
        }
      }
    }
  });

  it('la esquiva se lleva media sonrisa, y el ganador rie en el mismo instante en que cae el otro', () => {
    for (let seed = 0; seed < 100; seed++) {
      const scene = planFight(fight(seed));
      const caras = scene.beats.flatMap((b) =>
        b.moves.flatMap((m) => (m.kind === 'face' ? [{ at: b.at, m }] : [])),
      );
      const esquivas = scene.beats.filter((b) =>
        b.moves.some((m) => m.kind === 'pose' && m.anim === 'evade'),
      );
      for (const b of esquivas) {
        expect(b.moves.some((m) => m.kind === 'face' && m.cara === 'socarrona')).toBe(true);
      }
      // La ultima caida es la que decide; antes pueden caer mascotas.
      const ko = [...caras].reverse().find((c) => c.m.cara === 'derrotado');
      const risa = caras.find((c) => c.m.cara === 'alegria');
      if (ko !== undefined && risa !== undefined) expect(risa.at).toBe(ko.at);
    }
  });

  it('a x4 los gestos y los parpadeos duran lo mismo en tiempo real', () => {
    const scene = planFight(fight(7));
    for (const cambios of pistaDeCaras(scene, { parpadeo: true, escala: 4 }).values()) {
      const p = cambios.find((c) => c.cara === 'parpadeo');
      if (p === undefined) continue;
      const i = cambios.indexOf(p);
      expect((cambios[i + 1]?.at ?? 0) - p.at).toBeCloseTo(PARPADEO * 4, 9);
    }
  });

  it('entre dos gestos nunca asoma un destello de cara tranquila de menos de 0,3 s reales', () => {
    for (const escala of [1, 2, 4]) {
      for (let seed = 0; seed < 40; seed++) {
        for (const cambios of pistaDeCaras(planFight(fight(seed)), {
          parpadeo: true,
          escala,
        }).values()) {
          for (let i = 1; i < cambios.length - 1; i++) {
            const c = cambios[i];
            const antes = cambios[i - 1];
            const despues = cambios[i + 1];
            if (c?.cara !== 'neutral' || antes === undefined || despues === undefined) continue;
            if (antes.cara === 'parpadeo' || despues.cara === 'parpadeo') continue;
            expect(despues.at - c.at).toBeGreaterThanOrEqual(0.3 * escala - 1e-9);
          }
        }
      }
    }
  });

  it('a x2 los ojos siguen cerrandose de vez en cuando', () => {
    // El combate mas largo de los 16 primeros: en uno corto, uno de los dos puede
    // parpadear una sola vez por azar, y el test mediria el motor y no el parpadeo.
    const semillas = Array.from({ length: 16 }, (_, i) => i);
    const larga = semillas.reduce((a, b) => (fight(b).turns > fight(a).turns ? b : a));
    const scene = planFight(fight(larga));
    for (const cambios of pistaDeCaras(scene, { parpadeo: true, escala: 2 }).values()) {
      expect(cambios.filter((c) => c.cara === 'parpadeo').length).toBeGreaterThan(1);
    }
  });

  it('con menos movimiento no parpadea, pero los gestos se quedan', () => {
    const scene = planFight(fight(7));
    for (const cambios of pistaDeCaras(scene, { parpadeo: false }).values()) {
      expect(cambios.some((c) => c.cara === 'parpadeo')).toBe(false);
      expect(cambios.some((c) => c.cara !== 'neutral')).toBe(true);
    }
  });

  it('el mismo combate parpadea siempre igual', () => {
    const scene = planFight(fight(11));
    expect([...pistaDeCaras(scene)]).toEqual([...pistaDeCaras(planFight(fight(11)))]);
  });
});

/** Un evento minimo de cada tipo, para comprobar que ninguno se queda sin animar. */
function muestra(type: FightEvent['type']): FightEvent {
  switch (type) {
    case 'spawn':
      return { type, id: 'C', name: 'C', side: 'A', isPet: true, hp: 5, maxHp: 5, weapon: 'punos' };
    case 'turn':
      return { type, id: 'A' };
    case 'move':
    case 'attack':
      return type === 'move'
        ? { type, id: 'A', target: 'B' }
        : { type, id: 'A', target: 'B', weapon: 'punos' };
    case 'hit':
      return { type, id: 'A', target: 'B' };
    case 'evade':
    case 'block':
      return { type, id: 'B' };
    case 'counter':
      return { type, id: 'B', target: 'A' };
    case 'damage':
      return { type, id: 'B', amount: 3, hp: 7 };
    case 'heal':
      return { type, id: 'A', amount: 3, hp: 10 };
    case 'drawWeapon':
      return { type, id: 'A', weapon: 'chaira' };
    case 'throwWeapon':
      return { type, id: 'A', target: 'B', weapon: 'cascote' };
    case 'disarm':
      return { type, id: 'A', target: 'B', weapon: 'chaira' };
    case 'weaponLost':
      return { type, id: 'A', weapon: 'banqueta', reason: 'rota' };
    case 'skill':
      return { type, id: 'A', skill: 'revire' };
    case 'death':
      return { type, id: 'B' };
    case 'end':
      return { type, winner: 'A', turns: 4 };
    default:
      throw new Error(`sin muestra para ${type}`);
  }
}
