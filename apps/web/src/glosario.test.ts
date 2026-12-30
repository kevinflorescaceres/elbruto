import { describe, expect, it } from 'vitest';
import { FISTS, getSkill, getWeapon, PETS, SKILLS, WEAPONS } from '@camorra/engine';
import {
  anclaGlosario,
  avisoAncla,
  desdeFicha,
  gruposManas,
  listaManas,
  tablaArmas,
  tablaBichos,
} from './glosario.js';
import { describeSkill } from './skillText.js';

describe('anclaGlosario', () => {
  it('junta tipo e id, sin almohadilla', () => {
    expect(anclaGlosario('bicho', 'jabali')).toBe('bicho-jabali');
  });
});

describe('tablaArmas', () => {
  const tabla = tablaArmas();
  const filas = tabla.grupos.flatMap((g) => g.filas);
  const valor = (id: string, columna: string) => {
    const i = tabla.columnas.findIndex((c) => c.titulo === columna);
    return filas.find((f) => f.id === id)?.valores[i];
  };

  it('trae todo el catalogo, con los punos primero', () => {
    expect(filas[0]?.id).toBe(FISTS.id);
    expect(filas).toHaveLength(WEAPONS.length + 2);
    expect(new Set(filas.map((f) => f.id)).size).toBe(filas.length);
  });

  it('agrupa por categoria, en el orden del catalogo y con el nombre que lee el jugador', () => {
    expect(tabla.grupos.map((g) => g.titulo)).toEqual([
      'Ligeras',
      'Medias',
      'Largas',
      'Pesadas',
      'Arrojadizas',
      'Del campeón, solo cuando lo atacan',
    ]);
    for (const grupo of tabla.grupos) {
      const categorias = new Set(grupo.filas.map((f) => getWeapon(f.id).category));
      expect(categorias.size).toBe(1);
    }
  });

  it('las columnas comparan lo que cambia de un arma a otra, y cada una se explica', () => {
    expect(tabla.columnas.map((c) => c.titulo)).toEqual([
      'Daño',
      'Fuerza',
      'Cadencia',
      'Encadenar',
      'Precisión',
      'Rotura',
    ]);
    for (const columna of tabla.columnas) expect(columna.ayuda).toMatch(/\.$/);
  });

  it('las cifras salen del catalogo', () => {
    const w = getWeapon('hachuela');
    expect(valor('hachuela', 'Daño')).toBe(String(w.damage));
    expect(valor('hachuela', 'Fuerza')).toBe(`${w.strengthScale}%`);
    expect(valor('hachuela', 'Cadencia')).toBe(`Rápida (${w.interval})`);
    // La columna ya dice Cadencia: «Cadencia normal (88)» repetia la palabra.
    expect(valor('verduguillo', 'Cadencia')).toBe(`Normal (${getWeapon('verduguillo').interval})`);
    expect(valor('hachuela', 'Encadenar')).toBe(`${w.comboRate}%`);
    expect(valor('hachuela', 'Precisión')).toBe(`+${w.accuracyBonus}`);
    expect(valor('hachuela', 'Rotura')).toBe(`${w.breakChance}%`);
  });

  it('las notas dicen solo lo que las columnas no dicen', () => {
    const notas = (id: string) => filas.find((f) => f.id === id)?.notas;
    expect(notas('punos')).toBe('');
    expect(notas('hachuela')).toBe('Se puede lanzar');
    expect(notas('cuchillos')).toBe('5 lanzamientos');
    expect(notas('botija')).toBe('Un solo uso');
  });
});

describe('tablaBichos', () => {
  const tabla = tablaBichos();
  const filas = tabla.grupos.flatMap((g) => g.filas);

  it('trae cada bicho, sin grupos', () => {
    expect(tabla.grupos).toHaveLength(1);
    expect(tabla.grupos[0]?.titulo).toBeNull();
    expect(filas.map((f) => f.id)).toEqual(PETS.map((p) => p.id));
  });

  it('usa los nombres visibles de las aptitudes y explica cada columna', () => {
    expect(tabla.columnas.map((c) => c.titulo)).toEqual([
      'Vida',
      'Daño',
      'Precisión',
      'Reflejos',
      'Ritmo',
      'Aguante',
    ]);
    for (const columna of tabla.columnas) expect(columna.ayuda).toMatch(/\.$/);
  });

  it('una precision negativa lleva signo menos, no guion', () => {
    const i = tabla.columnas.findIndex((c) => c.titulo === 'Precisión');
    const jabali = filas.find((f) => f.id === 'jabali');
    expect(jabali?.valores[i]).toBe('\u22122');
  });
});

describe('listaManas', () => {
  it('cada maña dice si es pasiva o activa y que hace', () => {
    const manas = listaManas();
    expect(manas).toHaveLength(SKILLS.length);
    for (const mana of manas) {
      const skill = getSkill(mana.id);
      expect(mana.tipo).toBe(skill.type === 'pasiva' ? 'Pasiva' : 'Activa');
      expect(mana.resumen).toBe(describeSkill(skill));
    }
  });
});

describe('ninguna tabla tiene huecos', () => {
  it('cada fila tiene un valor por columna, sin undefined ni NaN', () => {
    for (const tabla of [tablaArmas(), tablaBichos()]) {
      for (const fila of tabla.grupos.flatMap((g) => g.filas)) {
        expect(fila.nombre).not.toBe('');
        expect(fila.valores).toHaveLength(tabla.columnas.length);
        for (const v of fila.valores) {
          expect(v).not.toBe('');
          expect(v).not.toMatch(/undefined|NaN|null/);
        }
      }
    }
  });
});

describe('desdeFicha', () => {
  it('acepta el estado que deja la ficha', () => {
    expect(desdeFicha({ ficha: 'duote', nombre: 'Duote' })).toEqual({
      ficha: 'duote',
      nombre: 'Duote',
    });
  });

  it('descarta cualquier otro estado del historial', () => {
    expect(desdeFicha(null)).toBeNull();
    expect(desdeFicha(undefined)).toBeNull();
    expect(desdeFicha('duote')).toBeNull();
    expect(desdeFicha({ ficha: 'duote' })).toBeNull();
    expect(desdeFicha({ ficha: 3, nombre: 'Duote' })).toBeNull();
  });
});

describe('avisoAncla', () => {
  it('no avisa sin ancla, ni con una entrada o seccion que existe', () => {
    expect(avisoAncla('')).toBeNull();
    for (const ancla of [
      'armas',
      'manas',
      'bichos',
      'arma-punos',
      'arma-hachuela',
      'mana-revire',
      'bicho-jabali',
    ]) {
      expect(avisoAncla(ancla), ancla).toBeNull();
    }
  });

  it('avisa, segun lo que se buscaba, si la entrada ya no esta', () => {
    expect(avisoAncla('arma-borrada')).toBe(
      'Esa arma ya no está en el glosario: puede que haya cambiado de nombre. Aquí tienes todas.',
    );
    expect(avisoAncla('mana-vieja')).toBe(
      'Esa maña ya no está en el glosario: puede que haya cambiado de nombre. Aquí tienes todas.',
    );
    expect(avisoAncla('bicho-gato')).toBe(
      'Ese bicho ya no está en el glosario: puede que haya cambiado de nombre. Aquí tienes todos.',
    );
    expect(avisoAncla('cualquier-cosa')).toBe(
      'Eso no está en el glosario. Aquí tienes todas las armas, mañas y bichos.',
    );
  });
});

describe('cifras sin ambiguedad', () => {
  it('el aguante de un bicho es lo que quita: va en negativo', () => {
    const tabla = tablaBichos();
    const i = tabla.columnas.findIndex((c) => c.titulo === 'Aguante');
    const chucho = tabla.grupos[0]?.filas.find((f) => f.id === 'chucho');
    expect(chucho?.valores[i]).toBe('\u22122');
  });

  it('la leyenda escribe las aptitudes con mayuscula, como el resto del juego', () => {
    const ayudas = tablaArmas()
      .columnas.map((c) => c.ayuda)
      .join(' ');
    expect(ayudas).not.toMatch(/la fuerza/);
    expect(ayudas).toMatch(/la Fuerza/);
  });

  it('la precision dice que son puntos de esquiva', () => {
    const precision = tablaArmas().columnas.find((c) => c.titulo === 'Precisión');
    expect(precision?.ayuda).toMatch(/puntos/);
  });
});

describe('gruposManas', () => {
  it('separa pasivas y activas, cada grupo con lo que significa', () => {
    const grupos = gruposManas();
    expect(grupos.map((g) => g.titulo)).toEqual(['Pasivas', 'Activas']);
    for (const g of grupos) expect(g.ayuda).toMatch(/\.$/);
    const total = grupos.reduce((n, g) => n + g.manas.length, 0);
    expect(total).toBe(SKILLS.length);
    for (const m of grupos[0]?.manas ?? []) expect(getSkill(m.id).type).toBe('pasiva');
    for (const m of grupos[1]?.manas ?? []) expect(getSkill(m.id).type).toBe('activa');
  });
});
