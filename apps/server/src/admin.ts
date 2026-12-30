/**
 * Comandos de retirada (PLAN.md §11): renombrar, borrar o botificar un luchador a peticion.
 *
 *   pnpm admin list-reports
 *   pnpm admin list-feedback
 *   pnpm admin rename <slug> <nombre nuevo>
 *   pnpm admin delete <slug>
 *   pnpm admin botificar <slug> [<slug> ...]
 *   pnpm admin recalcular-rachas
 *   pnpm admin tasas-victoria [--motor N] [--desde AAAA-MM-DD] [--min N]   (solo lee)
 *   pnpm admin medidas [AAAA-MM-DD]   (solo lee LOG_MEDIDAS)
 *   pnpm admin avisar "<texto>" [--desde "AAAA-MM-DD HH:MM"] [--hasta "AAAA-MM-DD HH:MM"]
 *   pnpm admin avisos
 *   pnpm admin quitar-aviso <id>
 */
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { ENGINE_VERSION } from '@camorra/engine';
import { enHoraDelJuego, instanteDe, publicarAviso, quitarAviso } from './avisoGeneral.js';
import { botificar } from './botificar.js';
import { prisma } from './db.js';
import { resumirMedidas } from './medidas.js';
import { recalcularRachas } from './rachas.js';
import { renombrar } from './renombrar.js';
import { tasasVictoria } from './tasasVictoria.js';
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

      console.log(`renombrado: ${slug} -> ${await renombrar(slug, nuevo)}`);
      break;
    }

    case 'delete': {
      const [slug] = args;
      if (slug === undefined) throw new Error('uso: delete <slug>');
      await prisma.brute.delete({ where: { slug } });
      console.log(`borrado: ${slug}`);
      break;
    }

    case 'botificar': {
      const hechos = await botificar(args);
      console.log(`botificados: ${hechos.join(', ')}`);
      break;
    }

    case 'list': {
      const [filter] = args;
      const where =
        filter === 'bots' ? { isBot: true } : filter === 'jugadores' ? { isBot: false } : {};
      const brutes = await prisma.brute.findMany({
        where,
        include: { keeper: { select: { id: true, email: true } } },
        orderBy: { level: 'desc' },
      });
      for (const b of brutes) {
        const keeper = b.keeper ? `${b.keeper.email} (${b.keeper.id.slice(0, 8)})` : 'sin keeper';
        console.log(
          `${b.slug.padEnd(24)} nivel ${String(b.level).padStart(2)}  ${b.isBot ? 'BOT' : 'JUG'}  ${keeper}`,
        );
      }
      console.log(`Total: ${brutes.length}`);
      break;
    }

    case 'recalcular-rachas': {
      const { peleas, peleones } = await recalcularRachas();
      console.log(`rachas recalculadas: ${peleas} peleas, ${peleones} peleones`);
      break;
    }

    case 'tasas-victoria': {
      const opcion = (nombre: string) => {
        const i = args.indexOf(`--${nombre}`);
        return i === -1 ? undefined : args[i + 1];
      };
      const numero = (nombre: string) => {
        const valor = opcion(nombre);
        return valor === undefined ? undefined : Number(valor);
      };
      const filtro = { motor: numero('motor'), desde: opcion('desde'), minPeleas: numero('min') };
      const tasas = await tasasVictoria(filtro);
      const { total } = tasas;
      console.log(
        `motor ${filtro.motor ?? ENGINE_VERSION}${filtro.desde ? ` desde ${filtro.desde}` : ''}: ` +
          `${total.peleas} peleas de ${total.atacantes} atacantes, gana ${total.gana ?? '-'} %`,
      );
      console.log('\n== por diferencia de nivel (rival menos atacante)');
      tabla(tasas.porDiferencia);
      console.log('\n== por grupo, segun cuanto ganan contra su nivel (8+ peleas a su nivel)');
      tabla(tasas.porGrupo);
      console.log(
        `\n== por atacante (${filtro.minPeleas ?? 15}+ peleas), los que mas van al -1 primero`,
      );
      tabla(tasas.porAtacante);
      break;
    }

    case 'medidas': {
      const archivo = process.env.LOG_MEDIDAS;
      if (archivo === undefined || archivo === '') throw new Error('falta LOG_MEDIDAS');
      tabla(resumirMedidas((await readFile(archivo, 'utf8')).split('\n'), args[0]));
      break;
    }

    case 'avisar': {
      // Estricto: una opcion mal escrita o un texto sin comillas no se publican a medias.
      const { values, positionals } = parseArgs({
        args,
        allowPositionals: true,
        options: { desde: { type: 'string' }, hasta: { type: 'string' } },
      });
      const [texto] = positionals;
      if (texto === undefined || positionals.length !== 1)
        throw new Error('uso: avisar "<texto>" [--desde "AAAA-MM-DD HH:MM"] [--hasta "..."]');
      const aviso = await publicarAviso(texto, {
        ...(values.desde !== undefined && { desde: instanteDe(values.desde) }),
        ...(values.hasta !== undefined && { hasta: instanteDe(values.hasta) }),
      });
      console.log(
        `aviso ${aviso.id}: de ${enHoraDelJuego(aviso.desde)} a ${enHoraDelJuego(aviso.hasta)}\n  ${aviso.texto}`,
      );
      break;
    }

    case 'avisos': {
      const avisos = await prisma.aviso.findMany({ orderBy: { desde: 'desc' }, take: 20 });
      const ahora = new Date();
      tabla(
        avisos.map((a) => ({
          id: a.id,
          estado: a.hasta <= ahora ? 'pasado' : a.desde > ahora ? 'programado' : 'puesto',
          desde: enHoraDelJuego(a.desde),
          hasta: enHoraDelJuego(a.hasta),
          texto: t(a.texto),
        })),
      );
      break;
    }

    case 'quitar-aviso': {
      const [id] = args;
      if (id === undefined) throw new Error('uso: quitar-aviso <id>');
      await quitarAviso(id);
      console.log(`quitado: ${id}`);
      break;
    }

    default:
      console.log(
        'comandos: list-reports | list-feedback | rename <slug> <nombre> | delete <slug> | botificar <slug>... | list [bots|jugadores] | recalcular-rachas | tasas-victoria [--motor N] [--desde AAAA-MM-DD] [--min N] | medidas [AAAA-MM-DD] | avisar "<texto>" [--desde "AAAA-MM-DD HH:MM"] [--hasta "..."] | avisos | quitar-aviso <id>',
      );
      process.exitCode = 1;
  }
}

/** Filas como columnas alineadas; un nulo (sin peleas en esa casilla) sale como «-». */
function tabla(filas: readonly object[]): void {
  if (filas.length === 0) {
    console.log('(nada)');
    return;
  }
  const columnas = Object.keys(filas[0]!);
  const celdas = filas.map((f) =>
    columnas.map((c) => String((f as Record<string, unknown>)[c] ?? '-')),
  );
  const anchos = columnas.map((c, i) =>
    Math.max(c.length, ...celdas.map((fila) => fila[i]!.length)),
  );
  const linea = (valores: string[]) =>
    valores.map((v, i) => (i === 0 ? v.padEnd(anchos[i]!) : v.padStart(anchos[i]!))).join('  ');
  console.log(linea(columnas));
  for (const fila of celdas) console.log(linea(fila));
}

await main();
await prisma.$disconnect();
