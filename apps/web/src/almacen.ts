/** Lo que la web guarda en el navegador (`localStorage`), sin cuenta. */
export type Almacen = Pick<Storage, 'getItem' | 'setItem'>;

/** El almacen puede no existir o lanzar (modo privado, cookies bloqueadas). */
export function almacenPorDefecto(): Almacen | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
