import { describe, expect, it } from 'vitest';
import {
  BOT_APODOS,
  BOT_NOMBRES,
  botCandidato,
  elegirNombreBot,
  esSlugBotAntiguo,
} from './botNames.js';

describe('nombres de bot', () => {
  it('40 nombres y 17 apodos, sin repetir', () => {
    expect(new Set(BOT_NOMBRES).size).toBe(40);
    expect(BOT_NOMBRES).toHaveLength(40);
    expect(new Set(BOT_APODOS).size).toBe(17);
    expect(BOT_APODOS).toHaveLength(17);
  });

  it('las 240 combinaciones base son distintas y sin numero', () => {
    const todos = Array.from({ length: 240 }, (_, k) => botCandidato(k, 0));
    expect(new Set(todos).size).toBe(240);
    for (const n of todos) expect(n).not.toMatch(/\d/);
  });

  it('formula', () => {
    expect(botCandidato(0, 0)).toBe('Choro del Cerro');
    expect(botCandidato(41, 0)).toBe('Bacán el Gallo');
    expect(botCandidato(0, 1)).toBe('Choro de la Chimba');
  });

  it('salta un nombre demasiado largo', () => {
    const k = Array.from({ length: 240 }, (_, x) => x).find((x) => botCandidato(x, 0).length > 24);
    expect(k).toBeDefined();
    const elegido = elegirNombreBot(k ?? 0, () => false, (n) => n.length <= 24);
    expect(elegido.length).toBeLessThanOrEqual(24);
    expect(elegido).not.toBe(botCandidato(k ?? 0, 0));
  });

  it('salta un slug ocupado', () => {
    expect(elegirNombreBot(0, (s) => s === 'choro-del-cerro', () => true)).toBe(
      'Choro de la Chimba',
    );
  });

  it('lanza si no queda ninguno', () => {
    expect(() => elegirNombreBot(0, () => true, () => true)).toThrow();
  });

  it('reconoce un slug de bot antiguo', () => {
    expect(esSlugBotAntiguo('zurdo-de-la-cava-3', 3)).toBe(true);
    expect(esSlugBotAntiguo('zurdo-de-la-cava-13', 3)).toBe(false);
    expect(esSlugBotAntiguo('choro-del-cerro', 3)).toBe(false);
  });
});
