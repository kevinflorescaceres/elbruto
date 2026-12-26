import { describe as group, expect, it } from 'vitest';
import { contarFotogramas } from './medida.js';

group('contarFotogramas', () => {
  it('cuenta los fotogramas por segundo y los tirones', () => {
    const c = contarFotogramas();
    for (let i = 0; i < 290; i++) c.fotograma(10);
    c.fotograma(100);
    expect(c.resumen()).toEqual({ fps: 97, tirones: 1, segundos: 3 });
  });

  it('la pestaña tapada no cuenta como lentitud', () => {
    const c = contarFotogramas();
    for (let i = 0; i < 300; i++) c.fotograma(10);
    c.fotograma(60_000);
    expect(c.resumen()).toEqual({ fps: 100, tirones: 0, segundos: 3 });
  });

  it('si se vio un momento, no dice nada', () => {
    const c = contarFotogramas();
    c.fotograma(16);
    expect(c.resumen()).toBeNull();
  });
});
