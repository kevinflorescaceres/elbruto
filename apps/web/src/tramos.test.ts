import { gsap } from 'gsap';
import { describe as group, expect, it } from 'vitest';
import { mulberry32 } from '@camorra/engine';
import { agruparPorTramos } from './tramos.js';

/** Una linea al azar donde todo se pisa: pocos objetos, cambios de golpe y movimientos largos. */
function montar(semilla: number, porTramo: number | null) {
  const rng = mulberry32(semilla);
  const objetos = Array.from({ length: 4 }, () => ({ x: 0, y: 0 }));
  const avisos: number[] = [];
  const linea = gsap.timeline({ paused: true });
  const instantes: number[] = [];
  for (let i = 0; i < 160; i++) {
    const at = Math.round(rng() * 2000) / 100;
    instantes.push(at);
    const cual = objetos[Math.floor(rng() * objetos.length)]!;
    const valor = Math.round(rng() * 100);
    const tipo = rng();
    if (tipo < 0.1) linea.call(() => avisos.push(i), undefined, at);
    else
      linea.to(
        cual,
        {
          [rng() < 0.5 ? 'x' : 'y']: valor,
          duration: tipo < 0.4 ? 0 : rng() * 3,
          immediateRender: false,
        },
        at,
      );
  }
  if (porTramo !== null) agruparPorTramos(linea, porTramo);
  return { linea, objetos, avisos, instantes };
}

group('agruparPorTramos', () => {
  it('se ve igual que sin agrupar: seguido, a saltos, hacia atras y en el instante justo', () => {
    for (let semilla = 0; semilla < 25; semilla++) {
      const suelta = montar(semilla, null);
      const junta = montar(semilla, 12);
      expect(junta.linea.duration()).toBeCloseTo(suelta.linea.duration(), 5);

      const rng = mulberry32(semilla + 1000);
      const seguido = Array.from({ length: 400 }, (_, i) => i * 0.06);
      const saltos = Array.from({ length: 80 }, () => rng() * suelta.linea.duration());
      for (const t of [...seguido, ...saltos, ...suelta.instantes, 0, 99]) {
        for (const { linea } of [suelta, junta]) linea.time(Math.min(t, linea.duration()));
        for (const [i, o] of suelta.objetos.entries()) {
          expect(junta.objetos[i]?.x, `semilla ${semilla}, ${t} s`).toBeCloseTo(o.x, 3);
          expect(junta.objetos[i]?.y, `semilla ${semilla}, ${t} s`).toBeCloseTo(o.y, 3);
        }
      }
      expect(junta.avisos).toEqual(suelta.avisos);
    }
  });

  it('deja unas pocas lineas hijas en vez de cientos', () => {
    const { linea } = montar(1, 40);
    expect(linea.getChildren(false)).toHaveLength(4);
  });
});
