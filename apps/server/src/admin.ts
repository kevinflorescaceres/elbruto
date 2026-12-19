/**
 * Comandos de retirada (PLAN.md §11): renombrar, deshabilitar, habilitar, banear, desbanear o botificar un luchador a peticion.
 *
 *   pnpm admin list-reports
 *   pnpm admin list-feedback
 *   pnpm admin rename <slug> <nombre nuevo>
 *   pnpm admin disable <slug> [razon]
 *   pnpm admin enable <slug>
 *   pnpm admin ban <slug> <razon>
 *   pnpm admin unban <slug>
 *   pnpm admin botificar <slug> [<slug> ...]
 *   pnpm admin recalcular-rachas
 */
import { createBrute } from '@camorra/engine';
import { appearanceSchema } from '@camorra/shared';
import { botificar } from './botificar.js';
import { asJson, prisma } from './db.js';
import { checkName } from './names.js';
import { recalcularRachas } from './rachas.js';
import { paraTerminal as t } from './terminal.js';

const [command, ...args] = process.argv.slice(2);

async function main(): Promise<void> {
  switch (command) {
    case 'list-reports': {
      const reports = await prisma.report.findMany({
        include: { brute: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      for (const r of reports) {
        console.log(`${r.createdAt.toISOString()}  ${r.brute.slug.padEnd(24)} ${t(r.reason)}`);
      }
      console.log(`${reports.length} denuncias`);
      break;
    }

    case 'list-feedback': {
      const reportes = await prisma.feedback.findMany({ orderBy: { createdAt: 'desc' }, take: 50 });
      for (const r of reportes) {
        const contacto = r.contact === null ? '' : `  (${t(r.contact)})`;
        console.log(
          `${r.createdAt.toISOString()}  ${t(r.page)}  ${t(r.viewport ?? '')}${contacto}`,
        );
        console.log(`  ${t(r.message).replaceAll('\n', '\n  ')}\n`);
      }
      console.log(`${reportes.length} reportes`);
      break;
    }

    case 'rename': {
      const [slug, ...rest] = args;
      const nuevo = rest.join(' ');
      if (slug === undefined || nuevo.length === 0) throw new Error('uso: rename <slug> <nombre>');

      const check = checkName(nuevo);
      if (!check.ok) throw new Error(check.reason);

      // El nombre define la apariencia; se regenera para que sigan cuadrando,
      // conservando el sexo (las filas antiguas no lo traen: eran hombres).
      const actual = await prisma.brute.findUniqueOrThrow({ where: { slug } });
      const gender = appearanceSchema.parse(actual.appearance).gender ?? 'male';
      const regenerado = createBrute(nuevo, gender);
      const updated = await prisma.brute.update({
        where: { slug },
        data: {
          name: regenerado.name,
          slug: regenerado.slug,
          appearance: asJson(regenerado.appearance),
        },
      });
      console.log(`renombrado: ${slug} -> ${updated.slug}`);
      break;
    }

    case 'disable': {
      const [slug, ...rest] = args;
      const reason = rest.join(' ') || null;
      if (slug === undefined) throw new Error('uso: disable <slug> [razon]');
      const row = await prisma.brute.findUniqueOrThrow({ where: { slug } });
      if (row.status === 'DISABLED') throw new Error('Ya está deshabilitado');
      if (row.status === 'BANNED') throw new Error('Está baneado; usa unban para restaurar');
      await prisma.$transaction(async (tx) => {
        await tx.brute.update({ where: { id: row.id }, data: { status: 'DISABLED' } });
        await tx.bruteStatusHistory.create({
          data: { bruteId: row.id, status: 'DISABLED', initiator: 'ADMIN', reason },
        });
      });
      console.log(`deshabilitado: ${slug}`);
      break;
    }

    case 'enable': {
      const [slug] = args;
      if (slug === undefined) throw new Error('uso: enable <slug>');
      const row = await prisma.brute.findUniqueOrThrow({ where: { slug } });
      if (row.status === 'ACTIVE') throw new Error('Ya está activo');
      if (row.status === 'BANNED') throw new Error('Está baneado; usa unban para restaurar');
      await prisma.$transaction(async (tx) => {
        await tx.brute.update({ where: { id: row.id }, data: { status: 'ACTIVE' } });
        await tx.bruteStatusHistory.create({
          data: { bruteId: row.id, status: 'ACTIVE', initiator: 'ADMIN', reason: null },
        });
      });
      console.log(`habilitado: ${slug}`);
      break;
    }

    case 'ban': {
      const [slug, ...rest] = args;
      const reason = rest.join(' ');
      if (slug === undefined || reason.length === 0) throw new Error('uso: ban <slug> <razon>');
      const row = await prisma.brute.findUniqueOrThrow({ where: { slug } });
      if (row.status === 'BANNED') throw new Error('Ya está baneado');
      await prisma.$transaction(async (tx) => {
        await tx.brute.update({ where: { id: row.id }, data: { status: 'BANNED' } });
        await tx.bruteStatusHistory.create({
          data: { bruteId: row.id, status: 'BANNED', initiator: 'ADMIN', reason },
        });
      });
      console.log(`baneado: ${slug}`);
      break;
    }

    case 'unban': {
      const [slug] = args;
      if (slug === undefined) throw new Error('uso: unban <slug>');
      const row = await prisma.brute.findUniqueOrThrow({ where: { slug } });
      if (row.status !== 'BANNED') throw new Error('No está baneado');
      await prisma.$transaction(async (tx) => {
        await tx.brute.update({ where: { id: row.id }, data: { status: 'ACTIVE' } });
        await tx.bruteStatusHistory.create({
          data: { bruteId: row.id, status: 'ACTIVE', initiator: 'ADMIN', reason: null },
        });
      });
      console.log(`desbaneado: ${slug}`);
      break;
    }

    case 'botificar': {
      const hechos = await botificar(args);
      console.log(`botificados: ${hechos.join(', ')}`);
      break;
    }

    case 'list': {
      const [filter] = args;
      const where = filter === 'bots' ? { isBot: true } : filter === 'jugadores' ? { isBot: false } : {};
      const brutes = await prisma.brute.findMany({
        where,
        include: { keeper: { select: { id: true, email: true } } },
        orderBy: { level: 'desc' },
      });
      for (const b of brutes) {
        const keeper = b.keeper ? `${b.keeper.email} (${b.keeper.id.slice(0, 8)})` : 'sin keeper';
        console.log(`${b.slug.padEnd(24)} nivel ${String(b.level).padStart(2)}  ${b.isBot ? 'BOT' : 'JUG'}  ${keeper}`);
      }
      console.log(`Total: ${brutes.length}`);
      break;
    }

    case 'recalcular-rachas': {
      const { peleas, peleones } = await recalcularRachas();
      console.log(`rachas recalculadas: ${peleas} peleas, ${peleones} peleones`);
      break;
    }

    default:
      console.log(
        'comandos: list-reports | list-feedback | rename <slug> <nombre> | disable <slug> [razon] | enable <slug> | ban <slug> <razon> | unban <slug> | botificar <slug>... | list [bots|jugadores] | recalcular-rachas',
      );
      process.exitCode = 1;
  }
}

await main();
await prisma.$disconnect();
