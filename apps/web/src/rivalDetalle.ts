/** Textos de la tarjeta grande del rival en la arena. Solo presentan: no deciden nada. */

/** Se puede pelear igual y da experiencia: lo que no hace es subir en la tabla. */
export const YA_VENCIDO = 'Ya le ganaste hoy · no suma en la competencia';
/** Lo que explica al tocarlo el liston de la tarjeta grande. */
export const PISTA_VENCIDO = 'Ya le ganaste hoy. Puedes repetir, pero no suma en la competencia.';
/** Donde no cabe entero, junto a un boton que ya dice de que va. */
export const YA_VENCIDO_CORTO = 'Ya le ganaste hoy, no suma';

/** Entre quienes sale «Al azar»: ahi no se ve al rival antes, asi que los ya vencidos, solo si no hay otros. */
export function paraElAzar<T extends { vencidoHoy: boolean }>(rivales: readonly T[]): readonly T[] {
  const nuevos = rivales.filter((r) => !r.vencidoHoy);
  return nuevos.length > 0 ? nuevos : rivales;
}

/** Como te ha ido contra el, desde tu lado: `racha` positiva si le vienes ganando. */
export function textoHistorial(racha: number | null): string | null {
  if (racha === null || racha === 0) return null;
  if (racha === 1) return 'Le ganaste la última';
  if (racha === -1) return 'Te ganó la última';
  return racha > 0 ? `Le has ganado las últimas ${racha}` : `Te ha ganado las últimas ${-racha}`;
}
