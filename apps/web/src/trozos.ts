/**
 * Las paginas van en trozos aparte (main.tsx), con el hash del contenido en el nombre.
 * Tras un despliegue, una pestana abierta de antes pide trozos que ya no existen: se
 * recarga sola y sigue en la misma direccion, con la version nueva.
 */
const CLAVE = 'camorra:recarga';
/** Si ya se recargo hace menos, no era eso: que salga el error, y no un bucle. */
const MARGEN_MS = 10_000;

interface Entorno {
  almacen: () => Pick<Storage, 'getItem' | 'setItem'>;
  recargar: () => void;
  ahora: () => number;
  conRed: () => boolean;
}

const navegador: Entorno = {
  almacen: () => window.sessionStorage,
  recargar: () => window.location.reload(),
  ahora: () => Date.now(),
  conRed: () => navigator.onLine,
};

function puedeRecargar({ almacen, ahora, conRed }: Entorno): boolean {
  // Sin red, recargar cambia nuestro error por el del navegador.
  if (!conRed()) return false;
  try {
    const sitio = almacen();
    if (ahora() - Number(sitio.getItem(CLAVE) ?? 0) < MARGEN_MS) return false;
    sitio.setItem(CLAVE, String(ahora()));
    return true;
  } catch {
    // Sin almacen no hay forma de saber si ya se recargo.
    return false;
  }
}

/** Baja el trozo de una pagina; si ya no esta, recarga una vez. */
export async function bajarPagina<T>(
  bajar: () => Promise<T>,
  entorno: Entorno = navegador,
): Promise<T> {
  try {
    return await bajar();
  } catch (error) {
    if (!puedeRecargar(entorno)) throw error;
    entorno.recargar();
    // La pagina se va: sin resolver, para no ensenar el error mientras tanto.
    return new Promise<never>(() => undefined);
  }
}
