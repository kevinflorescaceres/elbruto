import { describe as group, expect, it } from 'vitest';
import { FISTS, getWeapon, soloSeLanza, WEAPONS } from './catalog.js';

group('armas que se gastan', () => {
  it('toda arrojadiza tiene stock >= 1 y breakChance 0', () => {
    for (const w of WEAPONS.filter((w) => w.category === 'arrojadiza')) {
      expect(w.stock, w.id).not.toBeNull();
      expect(w.stock ?? 0, w.id).toBeGreaterThanOrEqual(1);
      expect(w.breakChance, w.id).toBe(0);
    }
  });

  it('ninguna arma de mano tiene stock', () => {
    for (const w of WEAPONS.filter((w) => w.category !== 'arrojadiza')) {
      expect(w.stock, w.id).toBeNull();
    }
  });

  it('stock cuadra con la categoria y throwWeight es un peso, no un interruptor', () => {
    for (const w of [FISTS, ...WEAPONS]) {
      // Toda arrojadiza trae tiros; ninguna de mano trae tiros.
      expect(w.stock !== null, w.id).toBe(soloSeLanza(w));
      expect(w.throwWeight, w.id).toBeGreaterThanOrEqual(0);
    }
    expect(FISTS.throwWeight).toBe(0);
    // Todas se lanzan (motor 9), y la Hachuela la que mas.
    const deMano = WEAPONS.filter((w) => !soloSeLanza(w));
    expect(deMano.every((w) => w.throwWeight > 0)).toBe(true);
    expect(getWeapon('hachuela').throwWeight).toBe(Math.max(...deMano.map((w) => w.throwWeight)));
  });

  it('breakChance va de 0 a 100', () => {
    for (const w of WEAPONS) {
      expect(w.breakChance, w.id).toBeGreaterThanOrEqual(0);
      expect(w.breakChance, w.id).toBeLessThanOrEqual(100);
    }
  });

  it('la banqueta es la mas fragil y la vara de las que menos', () => {
    const max = Math.max(...WEAPONS.map((w) => w.breakChance));
    expect(getWeapon('banqueta').breakChance).toBe(max);
    const deMano = WEAPONS.filter((w) => !soloSeLanza(w)).map((w) => w.breakChance);
    expect(getWeapon('vara').breakChance).toBe(Math.min(...deMano));
  });

  it('la botija y la garrafa son de un solo uso, los cuchillos de cinco', () => {
    expect(getWeapon('botija').stock).toBe(1);
    expect(getWeapon('garrafa').stock).toBe(1);
    expect(getWeapon('cuchillos').stock).toBe(5);
  });
});
