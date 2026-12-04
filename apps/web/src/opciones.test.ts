import { describe, expect, it } from 'vitest';
import { guardarOpciones, leerOpciones, OPCIONES_POR_DEFECTO } from './opciones.js';

function memoria(inicial?: string) {
  const datos = new Map<string, string>();
  if (inicial !== undefined) datos.set('camorra:opciones', inicial);
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
  };
}

const roto = {
  getItem: (): string | null => {
    throw new Error('bloqueado');
  },
  setItem: (): void => {
    throw new Error('bloqueado');
  },
};

describe('opciones', () => {
  it('sin nada guardado, las de por defecto: novedades al entrar', () => {
    expect(leerOpciones(memoria())).toEqual({ novedadesAlEntrar: true });
    expect(OPCIONES_POR_DEFECTO).toEqual({ novedadesAlEntrar: true });
  });

  it('guardar y leer', () => {
    const m = memoria();
    guardarOpciones({ novedadesAlEntrar: false }, m);
    expect(leerOpciones(m)).toEqual({ novedadesAlEntrar: false });
  });

  it('JSON roto o de otra forma: las de por defecto', () => {
    expect(leerOpciones(memoria('{'))).toEqual(OPCIONES_POR_DEFECTO);
    expect(leerOpciones(memoria('{"novedadesAlEntrar":"no"}'))).toEqual(OPCIONES_POR_DEFECTO);
    expect(leerOpciones(memoria('null'))).toEqual(OPCIONES_POR_DEFECTO);
  });

  it('sin almacen, o con uno que lanza, no se rompe nada', () => {
    expect(leerOpciones(null)).toEqual(OPCIONES_POR_DEFECTO);
    expect(leerOpciones(roto)).toEqual(OPCIONES_POR_DEFECTO);
    expect(() => guardarOpciones({ novedadesAlEntrar: false }, roto)).not.toThrow();
    expect(() => guardarOpciones({ novedadesAlEntrar: false }, null)).not.toThrow();
  });
});
