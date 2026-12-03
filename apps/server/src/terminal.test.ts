import { expect, it } from 'vitest';
import { paraTerminal } from './terminal.js';

it('ensena los caracteres de control como texto en vez de mandarlos a la terminal', () => {
  // Un reporte con secuencias ANSI podria borrar la pantalla o falsear lo que se ve.
  expect(paraTerminal('hola\u001b[2Jmundo')).toBe('hola\\x1b[2Jmundo');
  expect(paraTerminal('a\rb\u0007c\u009bd')).toBe('a\\x0db\\x07c\\x9bd');
  // Los que invierten el sentido del texto tambien.
  expect(paraTerminal('x\u202ey')).toBe('x\\u202ey');
});

it('deja saltos de linea, tabuladores, tildes y emojis', () => {
  expect(paraTerminal('línea 1\n\tlínea 2 ñ 👊')).toBe('línea 1\n\tlínea 2 ñ 👊');
});
