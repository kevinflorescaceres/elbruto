import { rmSync } from 'node:fs';
import { prisma } from '../apps/server/src/db.js';
import { BUZON } from './correos.js';

/**
 * Base limpia antes de cada pasada. Sin esto, la arena devuelve 6 rivales al
 * azar de entre todo lo acumulado y el peleon recien creado puede no salir.
 */
export default async function limpiar(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "TeamFightMember", "TeamFight", "Report", "Fight", "LevelUpChoice", "Brute", "Keeper", "DiaCerrado", "ProgresoLogro", "LogroGanado", "Aviso" RESTART IDENTITY CASCADE',
  );
  await prisma.$disconnect();
  rmSync(BUZON, { force: true });
}
