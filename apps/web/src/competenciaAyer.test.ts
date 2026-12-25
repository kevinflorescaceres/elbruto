import { describe, expect, it } from 'vitest';
import { textoBalance, textoDia, textoPodioPasado, textoPuesto } from './competenciaAyer.js';

describe('la competencia de ayer', () => {
  it('el balance, en singular y en plural', () => {
    expect(textoBalance({ ganadas: 1, perdidas: 1 })).toBe('1 ganada, 1 perdida');
    expect(textoBalance({ ganadas: 5, perdidas: 0 })).toBe('5 ganadas, 0 perdidas');
  });

  it('el puesto, y por que no lo tiene quien si gano', () => {
    expect(textoPuesto({ puesto: 6, ganadas: 3 })).toBe('Quedó 6.º');
    expect(textoPuesto({ puesto: null, ganadas: 0 })).toBe('Sin puesto');
    expect(textoPuesto({ puesto: null, ganadas: 2 })).toBe('Sin puesto: ya entraban dos tuyos');
  });

  it('el dia es el del calendario, sin moverlo la zona horaria', () => {
    expect(textoDia('2026-12-24', '2026-12-24')).toBe('ayer');
    expect(textoDia('2026-12-23', '2026-12-24')).toBe('el miércoles 23');
    const podio = { dia: '2026-12-22', puesto: 2, name: 'El Tila', slug: 'el-tila' };
    expect(textoPodioPasado(podio, '2026-12-24')).toBe('quedó 2.º el martes 22');
  });
});
