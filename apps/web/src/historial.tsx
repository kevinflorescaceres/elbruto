import { escalonRacha } from '@camorra/engine';

/**
 * Las piezas de una fila del historial de peleas: el resultado, la racha cortada y la fecha. Van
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
 * La racha de victorias que una derrota corto: la cuenta de palotes de la timba,
 * tachada, con la cifra al lado. Es el sello de racha («N seguidas») ya perdido:
 * mismo canto y mismos escalones (3, 5 y 10). La cifra se ve siempre, tambien en
 * el movil; a partir de 48rem la acompana la frase, la misma del fin de combate.
 */
export function RachaCortada({ racha }: { racha: number }) {
  const texto = `Se cortó tu racha de ${racha}`;
  return (
    <span
      className="racha-cortada"
      data-escalon={escalonRacha(racha)}
      role="img"
      aria-label={texto}
      title={texto}
    >
      <span className="racha-cortada-frase" aria-hidden="true">
        Se cortó tu racha
      </span>
      <span className="racha-cortada-sello" aria-hidden="true">
        <svg viewBox="0 0 12 12" width="12" height="12" focusable="false">
          {/* Tres palotes de tiza, algo torcidos, y un tachon que los cruza. */}
          <path className="palotes" d="M2.4 1.6 2.1 10.4M5.6 1.4 5.8 10.6M8.9 1.8 8.6 10.3" />
          <path className="tachon" d="M0.8 7.4 3.4 5.2 6 7.1 8.6 4.9 11.2 6.6" />
        </svg>
        {racha}
      </span>
    </span>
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
