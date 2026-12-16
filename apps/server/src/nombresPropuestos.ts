/**
 * Nombres que propone el formulario de crear («Proponer uno»): una palabra y un
 * mote al azar. Son datos, no reglas de juego, como los de los bots
 * (`botNames.ts`), y no comparten ni palabras ni motes con ellos: el peleon de un
 * jugador no debe parecer uno de la casa.
 *
 * Todo vale para hombre y para mujer: el nombre se puede pedir antes de elegir sexo.
 * Sin motes sobre defectos fisicos (rengo y similares).
 */

export const PALABRAS: readonly string[] = [
  'Candil',
  'Trueno',
  'Garrote',
  'Chispa',
  'Ceniza',
  'Tuerca',
  'Pulga',
  'Alicate',
  'Navaja',
  'Martillo',
  'Centella',
  'Relámpago',
  'Tizón',
  'Carbón',
  'Pólvora',
  'Mecha',
  'Cerrojo',
  'Candado',
  'Bisagra',
  'Tornillo',
  'Yunque',
  'Tenaza',
  'Serrucho',
  'Clavo',
  'Remache',
  'Ancla',
  'Timón',
  'Ventolera',
  'Temporal',
  'Marejada',
  'Granizo',
  'Escarcha',
  'Neblina',
  'Tormenta',
  'Terremoto',
  'Cascote',
  'Ladrillo',
  'Adoquín',
  'Guijarro',
  'Pedernal',
  'Astilla',
  'Hollín',
  'Brasa',
  'Fogata',
  'Puchero',
  'Cucharón',
  'Mendrugo',
  'Pimienta',
  'Comino',
  'Vinagre',
  'Canela',
  'Zarpa',
  'Colmillo',
  'Aguijón',
  'Alacrán',
  'Avispa',
  'Tábano',
  'Cuervo',
  'Lagarto',
  'Mochuelo',
];

export const MOTES: readonly string[] = [
  'sin Suerte',
  'sin Frenos',
  'sin Miedo',
  'sin Prisa',
  'sin Dueño',
  'sin Remedio',
  'sin Apellido',
  'sin Sueño',
  'sin Vuelta',
  'sin Permiso',
  'Malas Pulgas',
  'Siete Vidas',
  'Dos Caras',
  'Poca Paciencia',
  'Mala Sombra',
  'Mano Dura',
  'Puño Flojo',
  'Ojo Morado',
  'Cara de Palo',
  'Nudillos',
  'de la Cava',
  'del Muelle',
  'de Poniente',
  'del Callejón',
  'de la Esquina',
  'del Arrabal',
  'del Andén',
  'del Mercado',
  'del Subsuelo',
  'de la Azotea',
  'del Tranvía',
  'de Medianoche',
  'de Madrugada',
  'de los Lunes',
  'de Domingo',
  'de Nadie',
];

/** Un nombre al azar. `azar` da un numero en [0, 1). */
export function nombreAlAzar(azar: () => number = Math.random): string {
  const uno = (lista: readonly string[]) => lista[Math.floor(azar() * lista.length)] ?? '';
  return `${uno(PALABRAS)} ${uno(MOTES)}`;
}

const POR_TANDA = 20;
const TANDAS = 5;

/**
 * Un nombre permitido y libre, o null si no sale ninguno. Se mira la base por
 * tandas: con casi todos libres basta una consulta. No reserva nada: si alguien
 * lo coge antes de crear, decide la unicidad del slug, como siempre.
 */
export async function proponerNombre(
  /** El slug si el nombre vale, o null. */
  slugValido: (nombre: string) => string | null,
  ocupados: (slugs: string[]) => Promise<ReadonlySet<string>>,
  azar: () => number = Math.random,
): Promise<string | null> {
  for (let tanda = 0; tanda < TANDAS; tanda++) {
    const porSlug = new Map<string, string>();
    for (let i = 0; i < POR_TANDA; i++) {
      const nombre = nombreAlAzar(azar);
      const slug = slugValido(nombre);
      if (slug !== null) porSlug.set(slug, nombre);
    }
    const cogidos = await ocupados([...porSlug.keys()]);
    for (const [slug, nombre] of porSlug) if (!cogidos.has(slug)) return nombre;
  }
  return null;
}
