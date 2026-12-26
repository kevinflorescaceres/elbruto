/**
 * Lo que comparten el 1v1 y el 2v2 en la pantalla de combate. Puro: sin React.
 * Un 1v1 trae `snapshotA`/`snapshotB` y sus peleones se llaman `A` y `B` en el
 * log; un 2v2 trae `teamA`/`teamB` y se llaman `A0`, `A1`, `B0` y `B1`.
 */
import type { Appearance } from '@camorra/engine';
import type { DuoReplay, FightReplay } from '@camorra/shared';

export type CualquierCombate = FightReplay | DuoReplay;

export const esDuo = (replay: CualquierCombate): replay is DuoReplay => 'teamA' in replay;

/** Un peleon del combate, con el id que lleva en el log. */
export interface Peleon {
  id: string;
  side: 'A' | 'B';
  name: string;
  level: number;
  slug: string;
  appearance: Appearance;
}

/** Los peleones del combate (sin bichos): primero los de A, luego los de B. */
export function peleonesDe(replay: CualquierCombate): Peleon[] {
  if (esDuo(replay)) {
    const de = (side: 'A' | 'B', equipo: DuoReplay['teamA']): Peleon[] =>
      equipo.map((b, i) => ({
        id: `${side}${i}`,
        side,
        name: b.name,
        level: b.level,
        slug: b.slug,
        appearance: b.appearance,
      }));
    return [...de('A', replay.teamA), ...de('B', replay.teamB)];
  }
  const { snapshotA: a, snapshotB: b } = replay;
  return [
    { id: 'A', side: 'A', name: a.name, level: a.level, slug: a.slug, appearance: a.appearance },
    { id: 'B', side: 'B', name: b.name, level: b.level, slug: b.slug, appearance: b.appearance },
  ];
}

/**
 * "Fulano", "Fulano y Mengana" o "Fulano, Zutano e Isidro": delante de un nombre
 * que suena a "i" (Isidro, Hilario, pero no Hierro) el espanol pide "e".
 */
export function unirNombres(lista: readonly string[]): string {
  const ultimo = lista.at(-1);
  if (ultimo === undefined) return '';
  if (lista.length === 1) return ultimo;
  const y = /^h?[ií](?![aeoáéó])/i.test(ultimo) ? 'e' : 'y';
  return `${lista.slice(0, -1).join(', ')} ${y} ${ultimo}`;
}

/** Como se nombra a un lado: "Fulano" o "Fulano y Mengana". */
export function nombreDeLado(replay: CualquierCombate, side: 'A' | 'B'): string {
  return unirNombres(
    peleonesDe(replay)
      .filter((p) => p.side === side)
      .map((p) => p.name),
  );
}

/** "Fulano contra Mengano" o "Fulano y Zutana contra Mengano y Perenga". */
export const tituloDe = (replay: CualquierCombate): string =>
  `${nombreDeLado(replay, 'A')} contra ${nombreDeLado(replay, 'B')}`;

/** "Gana Fulano" o "Ganan Fulano y Zutana". */
export function cartelDeGanador(replay: CualquierCombate): string {
  const varios = peleonesDe(replay).filter((p) => p.side === replay.winner).length > 1;
  return `${varios ? 'Ganan' : 'Gana'} ${nombreDeLado(replay, replay.winner)}`;
}
