import { describe, expect, it } from 'vitest';
import { FISTS, getSkill, getWeapon, PETS, SKILLS, WEAPONS } from '@camorra/engine';
import { anclaGlosario, desdeFicha, entradasGlosario, type EntradaGlosario } from './glosario.js';
import { describeSkill } from './skillText.js';

const cifra = (entrada: EntradaGlosario | undefined, etiqueta: string) =>
  entrada?.cifras.find(([e]) => e === etiqueta)?.[1];

describe('anclaGlosario', () => {
  it('junta tipo e id, sin almohadilla', () => {
    expect(anclaGlosario('bicho', 'jabali')).toBe('bicho-jabali');
  });
});

describe('entradasGlosario', () => {
  const { armas, manas, bichos } = entradasGlosario();

  it('trae todo el catalogo, con los punos primero', () => {
    expect(armas[0]?.id).toBe(FISTS.id);
    expect(armas).toHaveLength(WEAPONS.length + 1);
    expect(manas).toHaveLength(SKILLS.length);
    expect(bichos).toHaveLength(PETS.length);
  });

  it('un arma de mano lleva sus cifras en este orden', () => {
    const hachuela = armas.find((a) => a.id === 'hachuela');
    expect(hachuela?.cifras.map(([e]) => e)).toEqual([
      'Categoría',
      'Daño',
      'Fuerza que suma',
      'Ritmo',
      'Encadenar',
      'Precisión extra',
      'Se lanza',
      'Rotura por golpe',
    ]);
  });

  it('las cifras salen del catalogo', () => {
    const w = getWeapon('hachuela');
    const hachuela = armas.find((a) => a.id === 'hachuela');
    expect(cifra(hachuela, 'Ritmo')).toBe(`Rápida (${w.interval})`);
    expect(cifra(hachuela, 'Encadenar')).toBe(`${w.comboRate}%`);
    expect(cifra(hachuela, 'Fuerza que suma')).toBe(`${w.strengthScale}%`);
    expect(cifra(hachuela, 'Rotura por golpe')).toBe(`${w.breakChance}%`);
    expect(cifra(hachuela, 'Precisión extra')).toBe(`+${w.accuracyBonus}`);
    expect(cifra(hachuela, 'Se lanza')).toBe('Sí');
  });

  it('una arrojadiza dice cuantos lanzamientos trae en vez de si se lanza', () => {
    const cuchillos = armas.find((a) => a.id === 'cuchillos');
    expect(cifra(cuchillos, 'Se lanza')).toBeUndefined();
    expect(cifra(cuchillos, 'Lanzamientos')).toBe('5');
  });

  it('una maña dice si es pasiva o activa y que hace', () => {
    for (const mana of manas) {
      const skill = getSkill(mana.id);
      expect(mana.cifras).toEqual([['Tipo', skill.type === 'pasiva' ? 'Pasiva' : 'Activa']]);
      expect(mana.resumen).toBe(describeSkill(skill));
    }
  });

  it('un bicho lleva sus cifras con los nombres visibles de las aptitudes', () => {
    expect(bichos[0]?.cifras.map(([e]) => e)).toEqual([
      'Vida',
      'Daño',
      'Precisión extra',
      'Ritmo',
      'Reflejos',
      'Coste de Aguante',
    ]);
  });

  it('ninguna entrada tiene huecos', () => {
    for (const entrada of [...armas, ...manas, ...bichos]) {
      expect(entrada.nombre).not.toBe('');
      expect(entrada.resumen).not.toBe('');
      for (const [, valor] of entrada.cifras) {
        expect(valor).not.toBe('');
        expect(valor).not.toMatch(/undefined|NaN|null/);
      }
    }
  });
});

describe('desdeFicha', () => {
  it('acepta el estado que deja la ficha', () => {
    expect(desdeFicha({ ficha: 'duote', nombre: 'Duote' })).toEqual({
      ficha: 'duote',
      nombre: 'Duote',
    });
  });

  it('descarta cualquier otro estado del historial', () => {
    expect(desdeFicha(null)).toBeNull();
    expect(desdeFicha(undefined)).toBeNull();
    expect(desdeFicha('duote')).toBeNull();
    expect(desdeFicha({ ficha: 'duote' })).toBeNull();
    expect(desdeFicha({ ficha: 3, nombre: 'Duote' })).toBeNull();
  });
});
