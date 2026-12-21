/** Textos de la tarjeta grande del rival en la arena. Solo presentan: no deciden nada. */

/** Como te ha ido contra el, desde tu lado: `racha` positiva si le vienes ganando. */
export function textoHistorial(racha: number | null): string | null {
  if (racha === null || racha === 0) return null;
  if (racha === 1) return 'Le ganaste la última';
  if (racha === -1) return 'Te ganó la última';
  return racha > 0 ? `Le has ganado las últimas ${racha}` : `Te ha ganado las últimas ${-racha}`;
}
