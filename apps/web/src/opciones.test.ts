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
  it('sin nada guardado, las de por defecto: novedades y peleas al entrar, fondo con la hora', () => {
    const todas = { novedadesAlEntrar: true, peleasAlEntrar: true, fondoFijo: false };
    expect(leerOpciones(memoria())).toEqual(todas);
    expect(OPCIONES_POR_DEFECTO).toEqual(todas);
  });

  it('guardar y leer', () => {
    const m = memoria();
    const elegidas = { novedadesAlEntrar: false, peleasAlEntrar: false, fondoFijo: true };
    guardarOpciones(elegidas, m);
    expect(leerOpciones(m)).toEqual(elegidas);
  });

  it('un valor guardado antes de peleasAlEntrar y fondoFijo se conserva', () => {
    expect(leerOpciones(memoria('{"novedadesAlEntrar":false}'))).toEqual({
      novedadesAlEntrar: false,
      peleasAlEntrar: true,
      fondoFijo: false,
    });
  });

  it('JSON roto o de otra forma: las de por defecto', () => {
    expect(leerOpciones(memoria('{'))).toEqual(OPCIONES_POR_DEFECTO);
    expect(leerOpciones(memoria('{"novedadesAlEntrar":"no"}'))).toEqual(OPCIONES_POR_DEFECTO);
    expect(leerOpciones(memoria('null'))).toEqual(OPCIONES_POR_DEFECTO);
  });

  it('sin almacen, o con uno que lanza, no se rompe nada', () => {
    expect(leerOpciones(null)).toEqual(OPCIONES_POR_DEFECTO);
    expect(leerOpciones(roto)).toEqual(OPCIONES_POR_DEFECTO);
    expect(() => guardarOpciones(OPCIONES_POR_DEFECTO, roto)).not.toThrow();
    expect(() => guardarOpciones(OPCIONES_POR_DEFECTO, null)).not.toThrow();
  });
});
