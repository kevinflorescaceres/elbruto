/**
 * Fallos de contrasena por correo. El limite por IP no basta: repartiendo los
 * intentos entre muchas IPs se puede probar claves contra una cuenta sin fin.
 *
 * Cuenta tambien los correos sin cuenta, para que el bloqueo no diga cuales la
 * tienen. Vive en memoria, como el rate limit: se pierde al reiniciar, y con una
 * sola maquina basta.
 */
export const FALLOS_MAX = 10;
export const BLOQUEO_MS = 15 * 60 * 1000;
/** Mas que esto y se tiran los que ya no bloquean, para no crecer sin fin. */
const TOPE_ENTRADAS = 10_000;

const intentos = new Map<string, { fallos: number; desde: number }>();

/** Si ese correo esta bloqueado ahora. */
export function bloqueado(email: string, ahora = Date.now()): boolean {
  const i = intentos.get(email);
  if (i === undefined) return false;
  if (ahora - i.desde > BLOQUEO_MS) {
    intentos.delete(email);
    return false;
  }
  return i.fallos >= FALLOS_MAX;
}

export function registrarFallo(email: string, ahora = Date.now()): void {
  const i = intentos.get(email);
  if (i === undefined || ahora - i.desde > BLOQUEO_MS) {
    if (intentos.size >= TOPE_ENTRADAS) {
      for (const [k, v] of intentos) if (ahora - v.desde > BLOQUEO_MS) intentos.delete(k);
    }
    intentos.set(email, { fallos: 1, desde: ahora });
    return;
  }
  i.fallos += 1;
}

export function olvidarFallos(email: string): void {
  intentos.delete(email);
}

/** Para los tests: cada uno empieza sin fallos. */
export function olvidarTodosLosFallos(): void {
  intentos.clear();
}
