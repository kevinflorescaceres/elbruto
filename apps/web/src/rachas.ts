/**
 * Las lineas de racha del final del combate. Solo texto: las reglas (que cuenta
 * como racha, como se suma, que es un gigante) son del motor. El replay trae lo
 * que valian las rachas antes de la pelea y aqui se calcula como quedan.
 */
import {
  esGigante,
  escalonRacha,
  RACHA_VISIBLE,
  rachaVisible,
  siguienteMatagigantes,
  siguienteRacha,
} from '@camorra/engine';
import type { FightReplay } from '@camorra/shared';

export interface LineaRacha {
  texto: string;
  tono: 'logro' | 'apagado';
  /** «Llevas N seguidas»: el modal del final la ensena como sello junto al titulo. */
  propia?: number;
}

/** Vacio para quien mira sin peleon en el combate. Todo desde el punto de vista del dueño. */
export function lineasDeRachas(replay: FightReplay, slugMio: string | undefined): LineaRacha[] {
  const soyA = slugMio === replay.snapshotA.slug;
  if (!soyA && slugMio !== replay.snapshotB.slug) return [];

  const gano = replay.winner === (soyA ? 'A' : 'B');
  const { rachas } = replay;
  const mio = soyA ? replay.snapshotA : replay.snapshotB;
  const rival = soyA ? replay.snapshotB : replay.snapshotA;
  const rivalEsBot = soyA ? replay.botB : replay.botA;
  const antes = soyA ? rachas.antesA : rachas.antesB;
  const antesRival = soyA ? rachas.antesB : rachas.antesA;
  const gigantesAntes = soyA ? rachas.matagigantesAntesA : rachas.matagigantesAntesB;
  const antesPareja = soyA ? rachas.rivalAntesAB : -rachas.rivalAntesAB;

  const lineas: LineaRacha[] = [];
  const despues = siguienteRacha(antes, gano);
  if (gano && rachaVisible(despues)) {
    lineas.push({ texto: `Llevas ${despues} seguidas.`, tono: 'logro', propia: despues });
  }
  if (!gano && antes >= RACHA_VISIBLE) {
    lineas.push({ texto: `Se cortó tu racha de ${antes}.`, tono: 'apagado' });
  }
  if (gano && !rivalEsBot && antesRival >= RACHA_VISIBLE) {
    lineas.push({ texto: `Le cortaste una racha de ${antesRival}.`, tono: 'logro' });
  }
  if (!rivalEsBot) {
    const pareja = siguienteRacha(antesPareja, gano);
    if (rachaVisible(pareja)) {
      lineas.push(
        pareja > 0
          ? { texto: `Le has ganado ${pareja} seguidas.`, tono: 'logro' }
          : { texto: `Te ha ganado ${-pareja} seguidas.`, tono: 'apagado' },
      );
    }
  }
  if (gano && esGigante(mio.level, rival.level)) {
    const gigantes = siguienteMatagigantes(gigantesAntes, mio.level, rival.level, gano);
    if (gigantes >= RACHA_VISIBLE) {
      lineas.push({ texto: `${gigantes} gigantes tumbados seguidos.`, tono: 'logro' });
    }
  }
  return lineas;
}

/** El sello de racha de un peleon: nada por debajo de RACHA_VISIBLE, en negativas o sin dato. */
export function selloDeRacha(
  racha: number | null,
): { escalon: 1 | 2 | 3; etiqueta: string } | null {
  if (racha === null) return null;
  const escalon = escalonRacha(racha);
  if (escalon === 0) return null;
  return { escalon, etiqueta: `Racha de ${racha} victorias` };
}
