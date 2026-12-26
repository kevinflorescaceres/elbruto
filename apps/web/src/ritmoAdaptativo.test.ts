import { describe as group, expect, it } from 'vitest';
import { RITMO, vigiaDeRitmo } from './ritmoAdaptativo.js';

/** Pasa `segundos` de fotogramas a `fps` y devuelve las rebajas que pidio. */
function correr(vigia: ReturnType<typeof vigiaDeRitmo>, fps: number, segundos: number): number[] {
  const pedidas: number[] = [];
  for (let i = 0; i < fps * segundos; i++) {
    const nueva = vigia.fotograma(1000 / fps);
    if (nueva !== null) pedidas.push(nueva);
  }
  return pedidas;
}

group('vigiaDeRitmo', () => {
  it('a buen ritmo no toca nada', () => {
    const vigia = vigiaDeRitmo();
    expect(correr(vigia, 60, 20)).toEqual([]);
    expect(vigia.rebaja).toBe(1);
  });

  it('lento una ventana entera, baja un escalon', () => {
    const vigia = vigiaDeRitmo();
    expect(correr(vigia, 25, RITMO.ventanaMs / 1000)).toEqual([RITMO.escalon]);
  });

  it('un tiron suelto no basta: hace falta la ventana entera lenta', () => {
    const vigia = vigiaDeRitmo();
    correr(vigia, 20, 1);
    expect(correr(vigia, 60, 3)).toEqual([]);
    expect(vigia.rebaja).toBe(1);
  });

  it('si sigue lento sigue bajando, pero no pasa del suelo ni vuelve a subir', () => {
    const vigia = vigiaDeRitmo();
    const pedidas = correr(vigia, 20, 60);
    expect(pedidas.length).toBeGreaterThan(1);
    expect(Math.min(...pedidas)).toBe(RITMO.suelo);
    expect(pedidas).toEqual([...pedidas].sort((a, b) => b - a));
    correr(vigia, 60, 20);
    expect(vigia.rebaja).toBe(RITMO.suelo);
  });

  it('una pausa larga (pestana oculta) vacia la ventana', () => {
    const vigia = vigiaDeRitmo();
    correr(vigia, 25, 2.5);
    expect(vigia.fotograma(5000)).toBeNull();
    expect(correr(vigia, 25, 2.5)).toEqual([]);
  });

  it('tan lento que cada fotograma pasa del hueco, tambien baja', () => {
    expect(correr(vigiaDeRitmo(), 3, 10)[0]).toBe(RITMO.escalon);
  });

  it('dos tirones seguidos al montar no cuentan como ritmo', () => {
    const vigia = vigiaDeRitmo();
    vigia.fotograma(1100);
    vigia.fotograma(900);
    expect(correr(vigia, 60, 10)).toEqual([]);
  });
});
