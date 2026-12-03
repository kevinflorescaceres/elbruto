/**
 * Texto de jugadores (denuncias, reportes) camino de la terminal de `pnpm admin`.
 * Los caracteres de control salen escritos (\x1b) en vez de ejecutarse: una
 * secuencia ANSI en un reporte podria borrar la pantalla, ocultar lineas o
 * cambiar el titulo de la ventana. Tambien los que invierten el sentido del texto.
 */
export function paraTerminal(texto: string): string {
  return texto
    // eslint-disable-next-line no-control-regex -- buscar caracteres de control es justo lo que hace
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, (c) => {
      return `\\x${c.charCodeAt(0).toString(16).padStart(2, '0')}`;
    })
    .replace(/[\u202a-\u202e\u2066-\u2069]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`);
}
