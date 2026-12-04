/**
 * Las piezas de una fila del historial de peleas: el resultado y la fecha. Van
 * aparte de `ui.tsx` porque las usa `AvisoPeleasModal`, que `ui.tsx` monta: desde
 * alli formaban un import circular.
 */

/**
 * Ganó o perdió, con su color y su palabra: el color solo no lo distingue quien
 * no ve el rojo del verde.
 */
export function Resultado({ gano }: { gano: boolean }) {
  return (
    <span className={gano ? 'resultado gana' : 'resultado pierde'}>{gano ? 'Ganó' : 'Perdió'}</span>
  );
}

/**
 * "hoy", "ayer" o la fecha corta: en un juego de cada dia, "24/11/2026" pesaba
 * mas que lo que contaba. El ano solo si no es este.
 */
export function cuando(iso: string, ahora = new Date()): string {
  const fecha = new Date(iso);
  const dia = (d: Date): number => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const dias = Math.round((dia(ahora) - dia(fecha)) / 86_400_000);
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'ayer';
  return fecha.toLocaleDateString('es', {
    day: 'numeric',
    month: 'short',
    ...(fecha.getFullYear() === ahora.getFullYear() ? {} : { year: 'numeric' }),
  });
}
