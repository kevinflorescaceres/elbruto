import { describe, expect, it } from 'vitest';
import { getPet, getWeapon, PETS, SKILLS, WEAPONS } from './catalog.js';
import {
  addXp,
  applyLevelUpOption,
  armasAElegir,
  armaSorpresa,
  createBrute,
  cupoDeManas,
  dejarManas,
  growTo,
  manasActivas,
  normalizarManejo,
  optionKey,
  puntuarArma,
  rollLevelUpOptions,
  slugify,
  STATS,
  xpForLevel,
  xpExtraRivalDelDia,
  xpPorPelea,
} from './brute.js';
import { mulberry32 } from './prng.js';
import { combatStats } from './simulate.js';
import type { Brute } from './types.js';

const NAMES = ['Garbanzo', 'La Chata', 'Pericote', 'Zurdo del Arrabal', 'Ñoño'];

describe('createBrute', () => {
  it('es determinista y depende solo del slug', () => {
    expect(createBrute('Garbanzo')).toEqual(createBrute('Garbanzo'));
    expect(createBrute('GARBANZO').slug).toBe(createBrute('garbanzo').slug);
  });

  it('nombres distintos dan luchadores distintos', () => {
    const seen = new Set(NAMES.map((n) => JSON.stringify(createBrute(n))));
    expect(seen.size).toBe(NAMES.length);
  });

  it('reparte 12 puntos con minimo 2 en cada stat', () => {
    for (const name of NAMES) {
      const brute = createBrute(name);
      // Las mejoras iniciales nunca son de stat, asi que el reparto se ve intacto.
      const total = STATS.reduce((sum, s) => sum + brute[s], 0);
      expect(total).toBe(12);
      for (const stat of STATS) expect(brute[stat]).toBeGreaterThanOrEqual(2);
    }
  });

  it('empieza a nivel 1 con una sola maña, sin arma ni mascota', () => {
    for (let i = 0; i < 200; i++) {
      const brute = createBrute(`novato numero ${i}`);
      expect(brute.level).toBe(1);
      expect(brute.pets).toEqual([]);
      expect(brute.weapons).toEqual([]);
      expect(brute.skills).toHaveLength(1);
      // Desarmar no sirve a nivel 1: nadie tiene arma.
      expect(brute.skills).not.toContain('desjarrete');
    }
  });

  it('slugify normaliza acentos, espacios y mayusculas', () => {
    expect(slugify('  El Ñoño  Choro ')).toBe('el-nono-choro');
    expect(() => createBrute('!!!')).toThrow();
  });
});

describe('rollLevelUpOptions', () => {
  const aguanteLibre = (brute: { endurance: number; pets: readonly string[] }): number =>
    brute.endurance - brute.pets.reduce((suma, id) => suma + getPet(id).enduranceCost, 0);

  it('es determinista para el mismo luchador y nivel', () => {
    const brute = createBrute('Garbanzo');
    expect(rollLevelUpOptions(brute)).toEqual(rollLevelUpOptions(brute));
  });

  it('nunca ofrece dos veces lo mismo ni algo que ya se tiene', () => {
    const rng = mulberry32(5);
    for (const name of NAMES) {
      let brute = createBrute(name);
      for (let level = 1; level < 40; level++) {
        const [a, b] = rollLevelUpOptions(brute);
        expect(optionKey(a)).not.toBe(optionKey(b));
        for (const option of [a, b]) {
          if (option.type === 'weapon') expect(brute.weapons).not.toContain(option.id);
          if (option.type === 'skill') expect(brute.skills).not.toContain(option.id);
          if (option.type === 'pet') {
            expect(brute.pets).not.toContain(option.id);
            expect(getPet(option.id).enduranceCost).toBeLessThanOrEqual(aguanteLibre(brute));
          }
        }
        brute = applyLevelUpOption(brute, rng() < 0.5 ? a : b, 'strength');
        brute = { ...brute, level: brute.level + 1 };
      }
    }
  });

  it('no ofrece un bicho que cueste mas aguante del que queda libre', () => {
    let ofrecidos = 0;
    for (let i = 0; i < 400; i++) {
      const base = createBrute(`flaco-${i}`);
      // Aguante 3 con un chucho (coste 2): queda 1, y el mastin (3) y el jabali (6) no caben.
      const brute = { ...base, level: 6, endurance: 3, pets: ['chucho'] };
      for (const option of rollLevelUpOptions(brute)) {
        if (option.type === 'pet') ofrecidos += 1;
      }
    }
    expect(ofrecidos).toBe(0);
  });

  it('sigue dando opciones con el catalogo agotado', () => {
    const base = createBrute('Garbanzo');
    const full = {
      ...base,
      level: 50,
      weapons: WEAPONS.map((w) => w.id),
      skills: SKILLS.map((s) => s.id),
      pets: PETS.map((p) => p.id),
    };
    const [a, b] = rollLevelUpOptions(full);
    expect(a.type).toBe('stat');
    expect(b.type).toBe('stat');
    expect(optionKey(a)).not.toBe(optionKey(b));
  });
});

describe('progresion', () => {
  it('addXp sube de nivel y conserva el sobrante', () => {
    const brute = createBrute('Garbanzo');
    expect(xpForLevel(1)).toBe(5);

    const once = addXp(brute, 4);
    expect(once.levelsGained).toBe(0);
    expect(once.brute.xp).toBe(4);

    const twice = addXp(once.brute, 2);
    expect(twice.levelsGained).toBe(1);
    expect(twice.brute.level).toBe(2);
    expect(twice.brute.xp).toBe(1);
  });

  it('xpExtraRivalDelDia: 1 de mas solo al perder la gratis', () => {
    expect(xpExtraRivalDelDia(false, true)).toBe(1);
    expect(xpExtraRivalDelDia(true, true)).toBe(0);
    expect(xpExtraRivalDelDia(false, false)).toBe(0);
    expect(xpExtraRivalDelDia(true, false)).toBe(0);
  });

  it('xpPorPelea: ganar y perder dan segun lo que te saca el rival', () => {
    const xp = (gano: boolean) => [-1, 0, 1, 2, 3].map((d) => xpPorPelea(10, 10 + d, gano));
    expect(xp(true)).toEqual([2, 3, 4, 5, 5]);
    expect(xp(false)).toEqual([1, 2, 2, 2, 2]);
  });

  it('xpPorPelea: fuera del rango de ataque no da mas ni menos que los extremos', () => {
    expect(xpPorPelea(10, 5, true)).toBe(2);
    expect(xpPorPelea(10, 20, true)).toBe(5);
  });

  it('xpForLevel va por tramos: 5, 15, 20 del 3 al 5, 2N+10 del 6 al 9 y 2N+9 desde el 10', () => {
    expect([1, 2, 3, 4, 5].map(xpForLevel)).toEqual([5, 15, 20, 20, 20]);
    expect([6, 7, 8, 9].map(xpForLevel)).toEqual([22, 24, 26, 28]);
    expect([10, 11, 20].map(xpForLevel)).toEqual([29, 31, 49]);
  });

  it('subir de nivel nunca cuesta menos que el nivel anterior', () => {
    for (let level = 1; level < 200; level++) {
      expect(xpForLevel(level + 1)).toBeGreaterThanOrEqual(xpForLevel(level));
    }
  });

  it('addXp sube como mucho un nivel y guarda el sobrante', () => {
    const { brute, levelsGained } = addXp(createBrute('Garbanzo'), 100);
    expect(levelsGained).toBe(1);
    expect(brute.level).toBe(2);
    expect(brute.xp).toBe(95);
  });

  it('growTo llega al nivel pedido sin perder mejoras', () => {
    const grown = growTo(createBrute('Garbanzo'), 20, mulberry32(3));
    expect(grown.level).toBe(20);
    expect(grown.weapons.length + grown.skills.length).toBeGreaterThan(1);
    expect(new Set(grown.weapons).size).toBe(grown.weapons.length);
  });
});

describe('armas nuevas en el reparto', () => {
  it('rollLevelUpOptions puede ofrecer garrafa, cuchillos y vara', () => {
    const vistas = new Set<string>();
    for (let i = 0; i < 2000 && vistas.size < 3; i++) {
      const brute = { ...createBrute(`reparto-${i}`), level: 2 + (i % 20) };
      for (const option of rollLevelUpOptions(brute)) {
        if (option.type === 'weapon') vistas.add(option.id);
      }
      for (const id of [...vistas])
        if (!['garrafa', 'cuchillos', 'vara'].includes(id)) vistas.delete(id);
    }
    expect([...vistas].sort()).toEqual(['cuchillos', 'garrafa', 'vara']);
  });
});

describe('armas que se entregan (motor 9)', () => {
  const clase = (id: string) => getWeapon(id).category;
  const nombres = Array.from({ length: 400 }, (_, i) => `entrega-${i}`);
  const deNivel = (n: string, level: number, weapons: string[] = []): Brute => ({
    ...createBrute(n),
    level,
    weapons,
  });

  it('a nivel 3 toca una de mano que no es pesada, y salen las ocho', () => {
    const vistas = new Set(nombres.map((n) => armaSorpresa(deNivel(n, 3)) ?? ''));
    expect(vistas.size).toBe(8);
    for (const id of vistas) expect(['rapida', 'media', 'larga']).toContain(clase(id));
  });

  it('a nivel 5 se elige entre dos de clases distintas, que no tiene, con pesadas', () => {
    const clases = new Set<string>();
    for (const n of nombres) {
      const [a, b] = armasAElegir(deNivel(n, 5, ['porra'])) ?? ['', ''];
      expect(clase(a)).not.toBe(clase(b));
      for (const id of [a, b]) {
        expect(['media', 'arrojadiza']).not.toContain(clase(id));
        clases.add(clase(id));
      }
    }
    expect(clases).toEqual(new Set(['rapida', 'larga', 'pesada']));
  });

  it('con armas de todas las clases siguen saliendo, y ninguna repetida', () => {
    const suyas = ['chaira', 'porra', 'vara', 'tranca'];
    for (const n of nombres) {
      expect(suyas).not.toContain(armaSorpresa(deNivel(n, 3, suyas)));
      const dos = armasAElegir(deNivel(n, 5, suyas)) ?? [];
      expect(new Set([...suyas, ...dos]).size).toBe(6);
    }
  });

  it('en los demas niveles no toca nada', () => {
    for (const level of [1, 2, 4, 6, 20]) {
      expect(armaSorpresa(deNivel('Garbanzo', level))).toBeNull();
      expect(armasAElegir(deNivel('Garbanzo', level))).toBeNull();
    }
    expect(armasAElegir(deNivel('Garbanzo', 3))).toBeNull();
    expect(armaSorpresa(deNivel('Garbanzo', 5))).toBeNull();
  });

  it('addXp entrega el arma al llegar a nivel 3, sin repartir su punto, y la dice', () => {
    const b = { ...deNivel('Garbanzo', 2), xp: xpForLevel(2) - 1 };
    const sube = addXp(b, 1);
    expect(sube.arma).toBe(armaSorpresa({ ...b, level: 3 }));
    expect(sube.brute.weapons).toEqual([sube.arma]);
    const suma = (x: Brute) => STATS.reduce((s, k) => s + x[k], 0);
    // Donde va lo elige su dueno, con la mejora.
    expect(suma(sube.brute)).toBe(suma(b));
    const puesto = puntuarArma(sube.brute, sube.arma ?? '', 'agility');
    expect(puesto).toEqual({ ...sube.brute, agility: b.agility + 1 });
    expect(addXp(b, 0).arma).toBeNull();
    // La de nivel 5 la elige el jugador.
    const cinco = addXp({ ...deNivel('Garbanzo', 4), xp: xpForLevel(4) }, 0);
    expect(cinco.arma).toBeNull();
    expect(cinco.brute.weapons).toEqual([]);
  });

  it('la mejora no ofrece un arma que ya sale a elegir', () => {
    for (const n of nombres) {
      const b = deNivel(n, 5, ['porra']);
      const dos = armasAElegir(b) ?? [];
      for (const o of rollLevelUpOptions(b, dos)) {
        if (o.type === 'weapon') expect(dos).not.toContain(o.id);
      }
    }
  });

  it('growTo recibe las suyas: una desde el nivel 3 y dos desde el 5', () => {
    for (const n of nombres.slice(0, 100)) {
      expect(growTo(createBrute(n), 3, mulberry32(1)).weapons.length).toBeGreaterThanOrEqual(1);
      expect(growTo(createBrute(n), 5, mulberry32(1)).weapons.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('desde la tercera arma sale la mitad, no menos', () => {
    const ofrecidas = (weapons: string[]): number =>
      nombres.filter((n) =>
        rollLevelUpOptions(deNivel(n, 10, weapons)).some((o) => o.type === 'weapon'),
      ).length / nombres.length;
    expect(ofrecidas(['chaira', 'porra'])).toBeGreaterThan(0.29);
    expect(ofrecidas(['chaira', 'porra', 'vara'])).toBeGreaterThan(0.15);
    expect(ofrecidas(['chaira', 'porra', 'vara'])).toBeLessThan(0.28);
  });
});

describe('sexo', () => {
  it('la mujer y el hombre del mismo nombre solo difieren en el sexo', () => {
    for (const n of ['Rosca la Brava', 'Matías Puñetas', 'Chirlo de la Cava']) {
      const h = createBrute(n, 'male');
      const m = createBrute(n, 'female');
      expect(m.appearance.gender).toBe('female');
      expect(h.appearance.gender).toBe('male');
      const { appearance: am, ...restoM } = m;
      const { appearance: ah, ...restoH } = h;
      expect(restoM).toEqual(restoH);
      expect({ ...am, gender: 'male' }).toEqual(ah);
    }
  });

  it('sin sexo, createBrute crea un hombre', () => {
    expect(createBrute('Nadie').appearance.gender).toBe('male');
  });
});

describe('cupo de manas (motor 9)', () => {
  const conManas = (level: number, cuantas: number): Brute => ({
    ...createBrute('Cupo'),
    level,
    skills: SKILLS.slice(0, cuantas).map((s) => s.id),
  });
  /** De cada 1000 subidas a ese nivel, en cuantas se le ofrece una mana. */
  const ofrecidas = (level: number, cuantas: number): number =>
    Array.from({ length: 1000 }, (_, i) => ({
      ...conManas(level, cuantas),
      slug: `cupo-${i}`,
    })).filter((b) => rollLevelUpOptions(b).some((o) => o.type === 'skill')).length;

  it('caben 3, 4 desde el nivel 25 y 5 desde el 50', () => {
    expect([1, 24, 25, 49, 50, 100].map(cupoDeManas)).toEqual([3, 3, 4, 4, 5, 5]);
  });

  describe('dejarManas', () => {
    const cifras = { endurance: 8, strength: 5, agility: 7, speed: 3 };
    const seis = SKILLS.slice(0, 6).map((s) => s.id);
    const b = { ...createBrute('Muchas'), ...cifras, level: 9, skills: seis };
    const [uno = '', dos = '', tres = '', cuatro = ''] = seis;

    it('se quedan las elegidas, en su orden, y 3 puntos por cada otra van a lo mas bajo', () => {
      const next = dejarManas(b, [cuatro, dos, uno]);
      expect(next?.skills).toEqual([uno, dos, cuatro]);
      expect(next).toMatchObject({ endurance: 8, strength: 8, agility: 8, speed: 8 });
      expect(b.skills).toHaveLength(6);
      expect(b.speed).toBe(3);
    });

    it('no vale con menos, con mas, repetidas ni ajenas', () => {
      expect(dejarManas(b, [uno, dos])).toBeNull();
      expect(dejarManas(b, [uno, dos, tres, cuatro])).toBeNull();
      expect(dejarManas(b, [uno, dos, dos])).toBeNull();
      expect(dejarManas(b, [uno, dos, 'nada'])).toBeNull();
    });

    it('las elegidas quedan prendidas, y lo de las armas no se toca', () => {
      const next = dejarManas({ ...b, manejo: { enCasa: [], punos: true, apagadas: [uno] } }, [
        uno,
        dos,
        tres,
      ]);
      expect(next?.manejo).toEqual({ enCasa: [], punos: true });
      expect(next && manasActivas(next)).toEqual([uno, dos, tres]);
    });
  });

  it('con el cupo lleno siguen saliendo, menos, y otra vez como siempre al abrirse un hueco', () => {
    expect(ofrecidas(10, 2)).toBeGreaterThan(300);
    expect(ofrecidas(10, 3)).toBeGreaterThan(130);
    expect(ofrecidas(10, 3)).toBeLessThan(260);
    expect(ofrecidas(24, 3)).toBeLessThan(260);
    expect(ofrecidas(25, 3)).toBeGreaterThan(300);
    expect(ofrecidas(50, 4)).toBeGreaterThan(300);
  });

  it('apagar una no cambia lo que se ofrece', () => {
    const b = conManas(10, 3);
    const apagada = { ...b, manejo: { enCasa: [], apagadas: [b.skills[0] ?? ''] } };
    expect(rollLevelUpOptions(apagada)).toEqual(rollLevelUpOptions(b));
  });

  it('lleva las primeras que caben, y las que apaga dejan sitio', () => {
    const b = conManas(10, 5);
    const [a0 = '', a1 = '', a2 = '', a3 = ''] = b.skills;
    expect(manasActivas(b)).toEqual([a0, a1, a2]);
    expect(manasActivas({ ...b, manejo: { enCasa: [], apagadas: [a1] } })).toEqual([a0, a2, a3]);
    expect(manasActivas({ ...b, level: 25 })).toHaveLength(4);
  });

  it('una nueva entra prendida si cabe, y apagada si no', () => {
    const nueva = { type: 'skill', id: 'desjarrete' } as const;
    expect(manasActivas(applyLevelUpOption(conManas(10, 2), nueva))).toContain('desjarrete');
    const llena = applyLevelUpOption(conManas(10, 3), nueva);
    expect(llena.skills).toContain('desjarrete');
    expect(manasActivas(llena)).toEqual(conManas(10, 3).skills);
  });

  it('una apagada no cuenta en el combate', () => {
    const b = { ...conManas(10, 0), skills: ['callo-viejo', 'mano-zurda'] };
    expect(combatStats(b).armor).toBeGreaterThan(0);
    const sin = combatStats({ ...b, manejo: { enCasa: [], apagadas: ['callo-viejo'] } });
    expect(sin.armor).toBe(0);
    expect(sin.block).toBeGreaterThan(0);
  });

  it('el ajuste guardado deja apagadas a la vista las que no caben, y quita las ajenas', () => {
    const b = conManas(10, 5);
    const [, a1 = '', , , a4 = ''] = b.skills;
    expect(normalizarManejo(b, { enCasa: [], apagadas: [a1, 'nada'] }).apagadas).toEqual([a1, a4]);
    expect(normalizarManejo(b, { enCasa: [] })).toEqual({ enCasa: [] });
  });

  it('quien crece solo no gasta niveles en manas que no le caben', () => {
    for (let i = 0; i < 100; i++) {
      const b = growTo(createBrute(`crece-${i}`), 20, mulberry32(i));
      expect(b.skills.length).toBeLessThanOrEqual(3);
    }
  });
});
