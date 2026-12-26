import { describe, expect, it } from 'vitest';
import { aparienciaCompleta, createBrute, mulberry32, RANGOS_APARIENCIA } from '@camorra/engine';
import {
  alAzar,
  alAzarUno,
  type Aspecto,
  BOCA_MELLADA,
  type CampoAspecto,
  GRUPOS_ASPECTO,
  marcada,
  nombrePuesto,
  opcionesDe,
  seVenIguales,
} from './opciones.js';
import { lookDeFrente, lookFrom } from './parts.js';
import { REST } from './poses.js';
import { figuraDe } from './svg.js';

const CAMPOS = Object.keys(RANGOS_APARIENCIA) as CampoAspecto[];
const aspecto = (nombre: string, gender: Aspecto['gender'] = 'male'): Aspecto => {
  const b = createBrute(nombre, gender);
  return aparienciaCompleta(b.appearance, b.slug);
};
const dibujo = (a: Aspecto, riendo = false) =>
  figuraDe(lookDeFrente(a, 'da-igual'), REST, undefined, riendo ? 'alegria' : 'neutral');
const muestra = Array.from({ length: 40 }, (_, i) =>
  aspecto(`Muestra ${i}`, i % 2 === 0 ? 'male' : 'female'),
);

describe('opciones de aspecto', () => {
  it('el editor cubre todos los campos, una vez cada uno', () => {
    expect(GRUPOS_ASPECTO.flatMap((g) => g.campos.map((c) => c.campo)).sort()).toEqual(
      [...CAMPOS].sort(),
    );
  });

  it('no hay dos opciones que se vean iguales, y estan todas las que el arte dibuja', () => {
    for (const gender of ['male', 'female'] as const) {
      const a: Aspecto = { ...aspecto('Base', gender), clothColor: 1, clothColor2: 3, mark: 0 };
      for (const campo of CAMPOS) {
        const ver = (v: number) =>
          dibujo({ ...a, [campo]: v }, campo === 'mouth' && v === BOCA_MELLADA);
        const opciones = opcionesDe(campo, a);
        const vistas = new Set(opciones.map((o) => ver(o.valor)));
        expect(vistas.size, `${campo} ${gender}`).toBe(opciones.length);
        expect(new Set(opciones.map((o) => o.nombre)).size).toBe(opciones.length);
        if (opciones.length === 0) continue;
        for (let v = 0; v <= RANGOS_APARIENCIA[campo]; v++)
          expect(vistas.has(ver(v)), `falta ${campo} ${v} ${gender}`).toBe(true);
      }
    }
  });

  it('siempre hay una marcada, y es la que se ve', () => {
    for (const a of muestra)
      for (const campo of CAMPOS) {
        const opciones = opcionesDe(campo, a);
        if (opciones.length === 0) continue;
        const puesta = marcada(campo, a);
        expect(
          opciones.map((o) => o.valor),
          campo,
        ).toContain(puesta);
        expect(dibujo({ ...a, [campo]: puesta })).toBe(dibujo(a));
      }
  });

  it('una mujer no elige barba, pero la guardada no se pierde', () => {
    const el = { ...aspecto('Barbudo'), beard: 5 };
    const ella: Aspecto = { ...el, gender: 'female' };
    expect(opcionesDe('beard', ella)).toEqual([]);
    expect(alAzar(ella).beard).toBe(5);
    expect(seVenIguales(ella, { ...ella, beard: 0 })).toBe(true);
    expect(seVenIguales(el, { ...el, beard: 0 })).toBe(false);
  });

  it('de frente se dibuja igual que con todos los giros', () => {
    for (const a of muestra)
      expect(dibujo(a)).toBe(figuraDe(lookFrom(a, 'da-igual'), REST, undefined, 'neutral'));
  });

  it('al azar sale otro, valido y del mismo sexo', () => {
    const rnd = mulberry32(7);
    for (const a of muestra) {
      const otro = alAzar(a, rnd);
      expect(otro.gender).toBe(a.gender);
      expect(seVenIguales(a, otro)).toBe(false);
      const { gender: _sexo, ...cara } = otro;
      expect(() => createBrute('Vale', 'male', cara)).not.toThrow();
    }
  });

  it('al azar de una sola cosa la cambia siempre, y nada mas', () => {
    const rnd = mulberry32(11);
    for (const a of muestra)
      for (const campo of CAMPOS) {
        const otro = alAzarUno(campo, a, rnd);
        if (opcionesDe(campo, a).length === 0) {
          expect(otro).toEqual(a);
          continue;
        }
        expect(marcada(campo, otro)).not.toBe(marcada(campo, a));
        expect({ ...otro, [campo]: a[campo] }).toEqual(a);
        expect(nombrePuesto(campo, otro)).not.toBe('');
      }
  });
});
