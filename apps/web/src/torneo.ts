/** Lo que decide que se ve en /torneo, sin React. */
import { nombreDeRonda } from '@camorra/engine';
import type { Torneo, TorneoLuchador } from '@camorra/shared';
import { unirNombres } from './combate.js';
import { esperaDeRenovar } from './portada.js';

type Hoy = NonNullable<Torneo['hoy']>;

/** La ultima ronda jugada; si ninguna, la primera. Un pase directo no se juega. */
export function rondaInicial(hoy: Hoy): number {
  return Math.max(1, ...hoy.cruces.filter((c) => c.id !== null).map((c) => c.ronda));
}

/** «cuartos», «la final», «la ronda 2»: la ronda dentro de una frase. */
export function rondaEnFrase(ronda: number, rondas: number): string {
  const nombre = nombreDeRonda(ronda, rondas).toLowerCase();
  return ronda === rondas || nombre.startsWith('ronda') ? `la ${nombre}` : nombre;
}

export interface LineaMia {
  /** Como entro al cuadro. */
  peleon: TorneoLuchador;
  /** Lo que sigue a su nombre: «pelea a las 19:00 contra Ana, en cuartos.» */
  texto: string;
  /** La pelea que lo cuenta: donde cayo o la final que gano. */
  peleaId: string | null;
}

/** Como va cada peleon mio en el cuadro de hoy. Quien no entro no sale. */
export function lineasMias({ hoy, mios }: Torneo): LineaMia[] {
  if (hoy === null) return [];
  return mios.flatMap(({ slug }): LineaMia[] => {
    // Vienen por orden de ronda: el ultimo donde sale es el que cuenta.
    const suyos = hoy.cruces.filter((c) => c.a?.slug === slug || c.b?.slug === slug);
    const ultimo = suyos.at(-1);
    if (ultimo === undefined) return [];
    const [peleon, rival] = ultimo.a?.slug === slug ? [ultimo.a, ultimo.b] : [ultimo.b, ultimo.a];
    if (peleon === null) return [];
    const donde = `en ${rondaEnFrase(ultimo.ronda, hoy.rondas)}`;
    if (ultimo.id !== null) {
      const gano = (ultimo.gana === 'A' ? ultimo.a : ultimo.b)?.slug === slug;
      return [{ peleon, texto: gano ? 'ganó el torneo.' : `cayó ${donde}.`, peleaId: ultimo.id }];
    }
    const contra = rival === null ? '' : ` contra ${rival.name}`;
    const cita = `elea a las ${horaDe(ultimo.empieza)}${contra}, ${donde}.`;
    // Solo mientras no se juega la ronda que se salta: despues, es una pelea como otra.
    const salta =
      suyos.some((c) => c.directo) && !hoy.cruces.some((c) => c.ronda === 1 && c.id !== null);
    const texto = salta
      ? `pasa directo. P${cita}`
      : `p${cita}${rival === null ? ' Rival por definir.' : ''}`;
    return [{ peleon, texto, peleaId: null }];
  });
}

/** Donde ofrecer el aviso de cada ronda: junto a los que pelean hoy o a los inscritos para manana. */
export function ofrecerAviso(t: Torneo): 'hoy' | 'manana' | null {
  if (lineasMias(t).some((l) => l.peleaId === null)) return 'hoy';
  return t.mios.some((m) => m.inscrito) ? 'manana' : null;
}

/** La linea de la portada: lo proximo que le toca a uno de los mios o, sin nada, lo de manana. */
export function lineaPortada(t: Torneo): string {
  // Los cruces vienen por ronda: el primero sin jugar donde hay uno mio es lo que viene antes.
  const mios = new Set(t.mios.map((m) => m.slug));
  const proximo = t.hoy?.cruces.find(
    (c) => c.id === null && !c.directo && (mios.has(c.a?.slug ?? '') || mios.has(c.b?.slug ?? '')),
  );
  const linea = lineasMias(t).find(
    ({ peleon }) => peleon.slug === proximo?.a?.slug || peleon.slug === proximo?.b?.slug,
  );
  if (linea !== undefined) return `${linea.peleon.name} ${linea.texto}`;
  const van = t.mios.filter((m) => m.inscrito).map((m) => m.name);
  if (van.length === 0) return 'Torneo de mañana: inscribe a tu peleón.';
  return `${unirNombres(van)} ${van.length > 1 ? 'van' : 'va'} en el torneo de mañana.`;
}

/** Lo que significo una pelea en el torneo. `gano` sin definir: quien solo mira. */
export function textoDeRonda(
  { ronda, rondas }: { ronda: number; rondas: number },
  gano: boolean | undefined,
  ganador: string,
): string {
  if (gano === false) return `Quedaste fuera en ${rondaEnFrase(ronda, rondas)}.`;
  if (ronda === rondas)
    return gano === true ? 'Te llevas la copa.' : `${ganador} se lleva la copa.`;
  const siguiente = rondaEnFrase(ronda + 1, rondas);
  return gano === true ? `Pasas a ${siguiente}.` : `${ganador} pasa a ${siguiente}.`;
}

/** Como van los mios para manana, y que se puede hacer. */
export function textoManana({ mios }: Torneo): { texto: string; accion: string } {
  if (mios.length === 0) return { texto: 'Mañana: aún no tienes peleón.', accion: 'Crear' };
  const van = mios.filter((m) => m.inscrito).map((m) => m.name);
  if (van.length === 0) return { texto: 'Mañana: no has inscrito a nadie.', accion: 'Inscribir' };
  return {
    texto: `Mañana ${van.length > 1 ? 'van' : 'va'} ${unirNombres(van)}.`,
    accion: 'Cambiar',
  };
}

/** Sin torneo hoy, su inscripcion paso a manana. Nulo si no tengo a nadie. */
export function textoSigue({ mios }: Torneo): string | null {
  const van = mios.filter((m) => m.inscrito);
  if (van.length === 0) return null;
  const inscritos = van.every((m) => m.appearance.gender === 'female') ? 'inscrita' : 'inscrito';
  const varios = van.length > 1;
  return `${unirNombres(van.map((m) => m.name))} ${varios ? 'siguen' : 'sigue'} ${inscritos}${varios ? 's' : ''} para mañana.`;
}

const diaAntes = (dia: string): string =>
  new Date(Date.parse(`${dia}T12:00:00Z`) - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** «de hoy», «de ayer» o «del 23 de diciembre». `manana`: el dia que se inscribe, que viene siempre. */
export function diaDelCampeon(dia: string, manana: string): string {
  const hoy = diaAntes(manana);
  if (dia === hoy) return 'de hoy';
  return dia === diaAntes(hoy) ? 'de ayer' : `del ${fechaDe(dia)}`;
}

/** Cuando deja de valer lo que hay en pantalla: la proxima ronda o, sin mas rondas, el cierre. */
export const proximoCambio = (t: Torneo): string => t.hoy?.proximaRonda ?? t.manana.cierraA;

/** ms hasta la proxima ronda o el cierre, mas 1 s. Si ya paso, se insiste (`esperaDeRenovar`). */
export const esperaDeTorneo = (t: Torneo, ahora: number, intento = 0): number =>
  esperaDeRenovar(new Date(proximoCambio(t)).getTime(), ahora, intento);

/** Los nombres que caben en una frase. */
const NOMBRES = 12;

/** «Ana, Beto y Caro» o, si son muchos, los primeros «y 20 más». */
export function textoInscritos(nombres: readonly string[]): string {
  if (nombres.length <= NOMBRES) return unirNombres(nombres);
  return `${nombres.slice(0, NOMBRES).join(', ')} y ${nombres.length - NOMBRES} más`;
}

/** Cuantos van y, si no llegan, cuantos faltan para que se juegue. */
export function textoCupo({ inscritos, minimo }: Torneo['manana']): string {
  const van = inscritos.length;
  const cuantos =
    van === 0 ? 'Todavía no hay nadie.' : `Hay ${van} ${van === 1 ? 'inscrito' : 'inscritos'}.`;
  const faltan = minimo - van;
  if (faltan <= 0) return cuantos;
  return `${cuantos} ${faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`} para que haya torneo.`;
}

/** «19:00», en la hora de Chile, que es la del juego: la final se anuncia a las 21:00. */
export const horaDe = (iso: string): string =>
  new Date(iso).toLocaleTimeString('es', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/Santiago',
  });

/** «25 de diciembre». */
export const fechaDe = (dia: string): string =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString('es', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
