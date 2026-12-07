/**
 * Lo que cambio en cada despliegue, contado para el jugador. Es la unica fuente:
 * la pagina /novedades lo pinta y `pnpm --filter @camorra/web novedades` saca la
 * ultima entrada en Markdown para el release de GitHub.
 *
 * La mas nueva primero. La fecha hace de identificador: dos despliegues el mismo
 * dia comparten entrada.
 *
 * Puro salvo el almacen, que se inyecta para poder probarlo.
 */
import { almacenPorDefecto, type Almacen } from './almacen.js';

export type TipoNovedad = 'nuevo' | 'cambio' | 'arreglo';

export interface Novedad {
  /** `YYYY-MM-DD`. */
  fecha: string;
  puntos: { tipo: TipoNovedad; texto: string }[];
}

export const ETIQUETA: Record<TipoNovedad, string> = {
  nuevo: 'Nuevo',
  cambio: 'Cambio',
  arreglo: 'Arreglo',
};

export const NOVEDADES: readonly Novedad[] = [
  {
    fecha: '2026-12-06',
    puntos: [
      {
        tipo: 'nuevo',
        texto:
          'Cuando una derrota te corta una racha, lo ves con un sello de palotes tachados y la cifra de la racha que perdiste: en el aviso de «Mientras no estabas» y en el historial de la ficha.',
      },
      {
        tipo: 'cambio',
        texto:
          '«Mientras no estabas» enseña hasta 10 peleas en vez de 5, una por línea, para verlas todas de un vistazo.',
      },
      {
        tipo: 'nuevo',
        texto: 'Cuatro tonos de piel nuevos para los peleones que se creen a partir de ahora.',
      },
      {
        tipo: 'cambio',
        texto:
          'Los ojos abiertos llevan un brillo en la pupila, y se leen mejor en todas las pieles, sobre todo en las más morenas.',
      },
      {
        tipo: 'cambio',
        texto:
          'Los peleones de piel más oscura se ven por ahora con el tono siguiente: con nuestro trazo grueso no se les leían bien los ojos ni la boca. Lo recuperaremos cuando el dibujo lo permita.',
      },
      {
        tipo: 'cambio',
        texto:
          'La venda de la frente pasa a ser una diadema de tela sobre el pelo: la venda tapaba las cejas, y con ellas el gesto.',
      },
      {
        tipo: 'cambio',
        texto:
          'Bocas nuevas: el mellado sonríe con la boca cerrada y enseña el hueco del diente al reír, al quejarse, al pegar y en su media sonrisa. Al hacer fuerza, los peleones aprietan los dientes en una mueca torcida.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Las bocas abiertas ya no se salen de la barbilla, el bigote ya no queda partido por la boca y los flequillos ya no tapan las cejas.',
      },
    ],
  },
  {
    fecha: '2026-12-05',
    puntos: [
      {
        tipo: 'nuevo',
        texto:
          'Rachas: con tres victorias seguidas o más, tu peleón luce un sello en la ficha, el ranking y la arena. La ficha cuenta también su mejor racha, a quién domina («Domina a»), su «Bestia negra» y los gigantes que lleva tumbados seguidos (matagigantes). Al final de cada combate te decimos cómo van.',
      },
      {
        tipo: 'nuevo',
        texto:
          'El final de las peleas 2v2 cuenta qué las decidió: el remate de un bicho, un aguante con 1 de vida, un desarme o un trago a tiempo.',
      },
      {
        tipo: 'cambio',
        texto:
          'El cascote ahora se llama camote: un trozo de cuneta, gris, como los que se tiran en Chile.',
      },
      {
        tipo: 'arreglo',
        texto: 'El golpe que tumba a un bicho a mitad de combate ya no sale acelerado.',
      },
    ],
  },
  {
    fecha: '2026-12-04',
    puntos: [
      {
        tipo: 'nuevo',
        texto:
          '«Mientras no estabas»: al entrar te contamos las peleas que otros jugadores empezaron contra tus peleones. Se apaga con «No volver a mostrar» o en Opciones.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Opciones, en el pie de cada página: por ahora, si quieres ver al entrar las novedades y el aviso de peleas.',
      },
      {
        tipo: 'nuevo',
        texto: 'Las novedades que no has visto salen en una ventana al entrar.',
      },
      {
        tipo: 'nuevo',
        texto:
          'En la arena, la pestaña «Bots» para pelear solo contra bots, que ahora tienen nombres chilenos.',
      },
      {
        tipo: 'cambio',
        texto: 'En el historial de cada peleón se ve si atacó o defendió.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Peleas 2v2: en «2v2» juntas a dos de tus peleones de nivel 3 o más y retas a una pareja de vuestro nivel. No tienen límite diario ni dan experiencia, y llevan su propio historial.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Cuentas: en «Entrar» puedes crear una con tu correo y una contraseña, y jugar los mismos peleones en el móvil y en el ordenador. La cuenta queda creada al abrir el enlace que te llega al correo.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Si olvidas la contraseña, pide un enlace para entrar: llega a tu correo y vale 30 minutos y una sola vez.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Al entrar en tu cuenta desde otro navegador, eliges si los peleones que tenías ahí se van con ella. Si no, siguen fuera y vuelven con su enlace de recuperación.',
      },
      {
        tipo: 'cambio',
        texto:
          'Con cuenta ya no hace falta guardar el enlace de recuperación de cada peleón. Y ese enlace cambia cada vez que se usa: el viejo deja de valer.',
      },
      {
        tipo: 'cambio',
        texto:
          'Tus peleones ya no pueden pelear entre ellos, y un recluta tuyo ya no da peleas extra a su maestro si los dos son tuyos.',
      },
    ],
  },
  {
    fecha: '2026-12-03',
    puntos: [
      {
        tipo: 'nuevo',
        texto:
          'Cada peleón viste según su nombre: jubón, chaleco, tirantes, mandil, blusón o remiendos. Cada atuendo tiene su propia silueta y se ve en el combate y en la ficha.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Los peleones de antes pueden estrenar la ropa que les toca o seguir con el jubón. La elección sale en su ficha y se hace una sola vez.',
      },
      {
        tipo: 'arreglo',
        texto: 'El límite de peleas diarias ya no se puede pasar lanzando varias a la vez.',
      },
    ],
  },
  {
    fecha: '2026-12-02',
    puntos: [
      {
        tipo: 'nuevo',
        texto:
          'En combate los peleones se plantan en guardia, girados hacia el rival, y vuelven a ella después de cada golpe. Cuando encajan uno, la guardia se rompe.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Cuatro maneras de celebrar la victoria: puño al cielo, sacar bíceps, un salto o brazos cruzados. Quien gana con un arma la levanta.',
      },
      {
        tipo: 'cambio',
        texto:
          'La imagen que sale al compartir Camorra muestra una estocada en plena pelea, con el nombre del juego.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Las armas cargan mejor el golpe: la pesada se descarga desde arriba, la banqueta ya no se empuña como una lanza, el cuchillo carga con la hoja hacia arriba y la rápida recoge el puño al costado. Ningún arma tapa ya la cara.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Quien se acerca a pegar se ve delante del rival, sin que el arma de este le atraviese, y el primer bicho de la fila ya no tapa las piernas de su dueño.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Las hojas de la chaira, la puntilla y los cuchillos de tiro se ven bien en el móvil.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Cuando desarman a tu peleón, su arma sale volando y se queda tirada en el suelo; cuando se le rompe, salta en dos trozos. Antes solo caía una bola gris.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Callo Viejo dice con claridad lo que hace: los golpes que recibes hacen menos daño.',
      },
      {
        tipo: 'cambio',
        texto:
          'Los peleones giran el cuerpo al pegar con la tranca, el chuzo o la vara: el torso se vuelve hacia el rival y las dos manos agarran el mango, cada brazo desde su hombro. La cabeza gira con el torso.',
      },
      {
        tipo: 'cambio',
        texto:
          'Los puñetazos y las armas de una mano también giran el torso, algo menos. El cruzado gira entero y el brazo sale de su hombro, no del otro.',
      },
      {
        tipo: 'arreglo',
        texto: 'La cinta del parche ya no tapa el otro ojo: sube por la frente.',
      },
      {
        tipo: 'arreglo',
        texto: 'El antebrazo ya no queda escondido bajo la manga cuando el brazo se dobla.',
      },
    ],
  },
  {
    fecha: '2026-12-01',
    puntos: [
      {
        tipo: 'nuevo',
        texto:
          'Los bichos estrenan dibujo: el chucho, flaco y con una mancha en el ojo; el mastín, con su collar de cuero; y el jabalí, con cerdas y colmillo. Además, cada uno es tan grande como lo que cuesta.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Al subir de nivel ves el bicho junto a tu peleón antes de elegirlo, y en la ficha cada bicho sale dibujado.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Glosario de armas, mañas y bichos: qué hace cada uno y con qué cifras pelea. Se llega desde el pie de la portada o tocando cualquier arma, maña o bicho de una ficha.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Cada arma tiene su dibujo: la chaira es una navaja, el chuzo lleva su gancho y la banqueta ya no parece una pala. Se ven así en el combate, en la ficha y en el glosario.',
      },
      {
        tipo: 'cambio',
        texto: 'En la ficha, cada arma y cada bicho dice qué hace, como ya hacían las mañas.',
      },
      {
        tipo: 'cambio',
        texto:
          'En el glosario, las armas y los bichos se comparan en tablas, cada cifra con lo que significa.',
      },
      {
        tipo: 'cambio',
        texto:
          'En el combate, los bichos forman detrás de su dueño, del más grande al más pequeño, con su barra de vida encima de cada uno. Su nombre aparece al entrar.',
      },
      {
        tipo: 'cambio',
        texto:
          'Los bichos trotan, muerden con la cabeza por delante y acusan los golpes. Al caer quedan patas arriba y se apartan al fondo.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Con «reducir movimiento» activado, el combate empieza en pausa con todos ya en escena, en vez de en una taberna vacía.',
      },
    ],
  },
  {
    fecha: '2026-11-30',
    puntos: [
      {
        tipo: 'nuevo',
        texto:
          'Ya puedes crear luchadoras: al poner el nombre, elige si tu peleón es hombre o mujer.',
      },
      {
        tipo: 'arreglo',
        texto:
          'La faja de las luchadoras se ajusta a la cadera, y las piernas de los peleones más anchos salen de la faja sin dejar escalón.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Arma nueva: la Hachuela. Se usa en la mano, pero tu peleón también puede lanzarla: pega más fuerte, aunque se queda en el suelo el resto del combate.',
      },
      {
        tipo: 'cambio',
        texto:
          'La botija y la garrafa ya no parecen piedras: son vasijas de barro que revientan en pedazos y salpican vino o agua. Además, cada lanzamiento es un solo impacto: las arrojadizas ya no encadenan golpes, y a cambio la maña pesa más en su daño.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Lanzar es solo lanzar: tu peleón ya no se acerca a golpear después de tirar el arma, y si el rival esquiva el tiro, lo ves pasar de largo.',
      },
    ],
  },
  {
    fecha: '2026-11-29',
    puntos: [
      {
        tipo: 'nuevo',
        texto: 'Al final del combate, una frase cuenta lo que lo decidió.',
      },
      {
        tipo: 'nuevo',
        texto: 'La primera vez que un peleón saca un arma, su nombre aparece a sus pies.',
      },
      {
        tipo: 'cambio',
        texto:
          'Al terminar se te dice «Ganaste» o «Perdiste», sin tener que buscar el nombre de tu peleón.',
      },
      {
        tipo: 'cambio',
        texto:
          'Los controles del combate van justo debajo de la escena, y «Repetir» ahora se llama «Ver otra vez», para que nadie lo confunda con pelear de nuevo.',
      },
      {
        tipo: 'cambio',
        texto:
          'El combate en texto se abre con el botón «En texto» de esos mismos controles, en vez de estar al fondo de la página.',
      },
      {
        tipo: 'cambio',
        texto:
          'La línea bajo la escena solo cuenta lo que no se ve, como las mañas o un arma perdida, y sale bajo el peleón al que le pasa.',
      },
      {
        tipo: 'cambio',
        texto:
          'Si llegas a un combate sin peleón, puedes crear el tuyo en la misma tarjeta del final.',
      },
      {
        tipo: 'arreglo',
        texto: 'Los números de un combo ya no se pisan unos a otros.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Al volver a ver un combate, cada peleón empieza con el arma que llevaba, aunque la perdiera a mitad.',
      },
    ],
  },
  {
    fecha: '2026-11-28',
    puntos: [
      {
        tipo: 'nuevo',
        texto: 'Tres armas nuevas: la Vara de Fresno, la Garrafa de Greda y los Cuchillos de Tiro.',
      },
      {
        tipo: 'cambio',
        texto:
          'Las armas arrojadizas se acaban. La botija y la garrafa revientan en el primer lanzamiento, el cascote trae 3 tiros y los cuchillos 5. Cuando se acaban, tu peleón saca otra arma o sigue a puños.',
      },
      {
        tipo: 'cambio',
        texto:
          'Las armas de mano pueden romperse al golpear. La banqueta es la más frágil y la vara casi no se rompe. Tener varias armas ahora sirve de algo.',
      },
      {
        tipo: 'cambio',
        texto:
          'Desde el nivel 5 se sube más rápido. Tu barra de experiencia puede verse distinta: no pierdes nada de lo que llevas.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Quien muere de un contraataque se queda tendido donde cayó, en vez de volver andando partido en dos.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Cuando a tu peleón se le rompe el arma, la lleva en la mano hasta que se rompe, en vez de pelear con las manos vacías desde el principio.',
      },
    ],
  },
];

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** Sin `Date`: con zona horaria, el 28 a medianoche UTC se pintaba 27 en Chile. */
export function formatearFecha(iso: string): string {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return `${dia} de ${MESES[(mes ?? 1) - 1]} de ${anio}`;
}

/**
 * Sin vista guardada es la primera visita: no hay nada "nuevo" para quien no
 * conocia lo de antes. `estrenarVista` la guarda para que el siguiente cambio si avise.
 */
export const hayNovedad = (vista: string | null): boolean =>
  vista !== null && NOVEDADES[0] !== undefined && vista !== NOVEDADES[0].fecha;

/** Como mucho, las que caben en el modal de entrada; el resto, en /novedades. */
const MAX_EN_MODAL = 3;

/**
 * Lo que el modal de entrada ensena. Quien llega por primera vez no ve nada: aun
 * no sabe de que va el juego y el modal le tapaba la portada. Las fechas son ISO,
 * asi que compararlas como cadenas las ordena.
 */
export function novedadesSinVer(
  vista: string | null,
  todas: readonly Novedad[] = NOVEDADES,
): { entradas: Novedad[]; hayMas: boolean } {
  if (vista === null) return { entradas: [], hayMas: false };
  const nuevas = todas.filter((n) => n.fecha > vista);
  return { entradas: nuevas.slice(0, MAX_EN_MODAL), hayMas: nuevas.length > MAX_EN_MODAL };
}

const CLAVE = 'camorra:novedades-vista';

export function leerVista(almacen: Almacen | null = almacenPorDefecto()): string | null {
  try {
    return almacen?.getItem(CLAVE) ?? null;
  } catch {
    return null;
  }
}

export function marcarVista(almacen: Almacen | null = almacenPorDefecto()): void {
  const ultima = NOVEDADES[0];
  if (ultima === undefined) return;
  try {
    almacen?.setItem(CLAVE, ultima.fecha);
  } catch {
    // Sin almacen todo es primera visita: ni punto ni modal, y no rompe nada.
  }
}

/** En la primera visita, da por vista la ultima entrada; despues no toca nada. */
export function estrenarVista(almacen: Almacen | null = almacenPorDefecto()): void {
  if (leerVista(almacen) === null) marcarVista(almacen);
}

export function aMarkdown(n: Novedad): string {
  const puntos = n.puntos.map((p) => `- **${ETIQUETA[p.tipo]}:** ${p.texto}`).join('\n');
  return `## ${formatearFecha(n.fecha)}\n\n${puntos}\n`;
}
