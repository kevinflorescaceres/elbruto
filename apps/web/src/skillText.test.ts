import { describe, expect, it } from 'vitest';
import { getPet, getSkill, getWeapon, PETS, SKILLS } from '@camorra/engine';
import { cadencia, describePet, describeSkill, describeWeapon, puntoDe } from './skillText.js';

describe('describeSkill', () => {
  it('describe cada maña del catalogo con una frase acabada en punto', () => {
    for (const skill of SKILLS) {
      const texto = describeSkill(skill);
      expect(texto.length).toBeGreaterThan(10);
      expect(texto.endsWith('.')).toBe(true);
    }
  });

  it('usa los numeros del catalogo y los nombres visibles de las aptitudes', () => {
    expect(describeSkill(getSkill('resuello'))).toBe(
      'Por debajo del 30% de vida, +8 de Ritmo el resto de la pelea.',
    );
    expect(describeSkill(getSkill('callo-viejo'))).toContain('hacen un 12% menos');
    expect(describeSkill(getSkill('revire'))).toContain('20%');
  });

  it('las activas dicen que son de un solo uso', () => {
    for (const skill of SKILLS.filter((s) => s.type === 'activa')) {
      expect(describeSkill(skill)).toContain('una vez por pelea');
    }
  });
});

describe('describeWeapon', () => {
  it('avisa del stock y de la fragilidad', () => {
    expect(describeWeapon(getWeapon('botija'))).toMatch(/ · un solo uso$/);
    expect(describeWeapon(getWeapon('cuchillos'))).toMatch(/ · 5 lanzamientos$/);
    expect(describeWeapon(getWeapon('banqueta'))).toMatch(/ · frágil$/);
    expect(describeWeapon(getWeapon('hachuela'))).toMatch(/ · se lanza a menudo$/);
    expect(describeWeapon(getWeapon('chaira'))).toBe('Arma ligera · 6 de daño · muy rápida');
  });
});

describe('describePet', () => {
  it('dice vida, daño, ritmo y lo que cuesta de Aguante', () => {
    expect(describePet(getPet('chucho'))).toBe(
      '26 de vida · 5 de daño · ataque rápido · quita 2 de Aguante',
    );
  });

  it('describe cada bicho del catalogo con sus cifras', () => {
    for (const pet of PETS) {
      expect(describePet(pet)).toContain(`${pet.hp} de vida`);
      expect(describePet(pet)).toContain(`quita ${pet.enduranceCost} de Aguante`);
    }
  });
});

describe('cadencia', () => {
  it('concuerda en masculino', () => {
    expect(cadencia(80, 'm')).toBe('rápido');
    expect(cadencia(150, 'm')).toBe('muy lento');
    expect(cadencia(90, 'm')).toBe('cadencia normal');
  });

  it('por defecto sigue en femenino, como las armas', () => {
    expect(cadencia(80)).toBe('rápida');
  });
});

describe('puntoDe', () => {
  it('cada clase suma en lo suyo, y desde la tercera arma el doble', () => {
    expect(puntoDe('tranca', [])).toBe('+1 de Fuerza');
    expect(puntoDe('chaira', ['tranca'])).toMatch(/^\+1 de /);
    expect(puntoDe('tranca', ['chaira', 'chuzo'])).toBe('+2 de Fuerza');
  });
});
