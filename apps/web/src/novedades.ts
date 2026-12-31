/**
 * Lo que cambio en cada despliegue, contado para el jugador. Es la unica fuente:
 * la pagina /novedades lo pinta y `pnpm --filter @camorra/web novedades` saca la
 * ultima entrada en Markdown para el release de GitHub.
 *
 * La mas nueva primero. La fecha hace de identificador: dos despliegues el mismo
 * dia comparten entrada.
 *
 * Con una fecha nueva, cambia tambien `ULTIMA_NOVEDAD` (novedadesVista.ts). Este archivo
 * va en un trozo aparte: no lo importes desde nada que se baje al arrancar (`ui.tsx`, la portada).
 */

import { formatearFecha } from './fecha.js';

export { formatearFecha };

export type TipoNovedad = 'nuevo' | 'cambio' | 'arreglo';

export interface PuntoNovedad {
  tipo: TipoNovedad;
  /**
   * Lo que cambia (una estadistica, una maña, un arma), en negrita delante del
   * texto: «Aguante: todos empiezan…». El texto sigue en minuscula tras los dos puntos.
   */
  sujeto?: string;
  texto: string;
  /** Al final del texto: donde se explica entero. No sale en el release de GitHub. */
  enlace?: { a: string; texto: string };
}

/** Un apartado de una entrada larga, como un cambio de motor. Un solo nivel. */
export interface CategoriaNovedad {
  titulo: string;
  puntos: PuntoNovedad[];
}

export interface Novedad {
  /** `YYYY-MM-DD`. */
  fecha: string;
  /** Para las entradas largas: «Cambio de motor». */
  titulo?: string;
  /** Los puntos sueltos, sin categoria. */
  puntos?: PuntoNovedad[];
  categorias?: CategoriaNovedad[];
  /** Una frase al final, tras las categorias: «Los combates anteriores no cambian». */
  cierre?: string;
}

export const ETIQUETA: Record<TipoNovedad, string> = {
  nuevo: 'Nuevo',
  cambio: 'Cambio',
  arreglo: 'Arreglo',
};

export const NOVEDADES: readonly Novedad[] = [
  {
    fecha: '2026-12-31',
    categorias: [
      {
        titulo: 'Competencia',
        puntos: [
          {
            tipo: 'cambio',
            sujeto: 'Ahora es por puntos',
            texto:
              'gana el que junte más en el día. Cada pelea donde atacas te da los mismos puntos que experiencia, también si pierdes.',
            enlace: { a: '/como-se-juega#competencia', texto: 'Ver cómo funciona' },
          },
          {
            tipo: 'nuevo',
            sujeto: 'Ganarle al podio',
            texto:
              'si le ganas a uno del podio de hoy o de ayer, son 2 puntos más. Esos 2 no son experiencia. Al elegir rival ves quién los da, y al terminar, cuánto sumaste.',
          },
          {
            tipo: 'nuevo',
            sujeto: 'Bajó al primero',
            texto:
              'si le ganas al que va primero, se ve en la tabla todo el día, y en tu ficha queda cuántas veces lo hiciste.',
          },
          {
            tipo: 'cambio',
            texto:
              'Tiene su propio lugar en el menú. El reloj cambia de color en la última hora, y en los últimos 10 minutos late.',
          },
        ],
      },
      {
        titulo: 'Premios',
        puntos: [
          {
            tipo: 'nuevo',
            sujeto: 'La Defensora',
            texto:
              'el primero de la competencia la lleva todo el día siguiente. Es un arma que no se consigue de otra forma, y solo la usa cuando lo atacan.',
            enlace: { a: '/competencia', texto: 'Ver la competencia' },
          },
          {
            tipo: 'nuevo',
            texto:
              'Los tres del podio tienen una pelea más al día siguiente. Da experiencia, pero no suma en la competencia.',
          },
        ],
      },
      {
        titulo: 'Ranking',
        puntos: [
          {
            tipo: 'cambio',
            sujeto: 'El de hoy',
            texto:
              'está aparte de la competencia y cuenta todas tus peleas del día, también cuando te atacan. No da premios.',
            enlace: { a: '/ranking/hoy', texto: 'Ver el ranking de hoy' },
          },
          {
            tipo: 'nuevo',
            sujeto: 'Los más buscados',
            texto: 'a quiénes ataca hoy más gente distinta.',
            enlace: { a: '/ranking/hoy?ver=buscados', texto: 'Ver los más buscados' },
          },
          {
            tipo: 'cambio',
            sujeto: 'El histórico',
            texto: 'ahora manda quién ha ganado más peleas. El nivel solo desempata.',
            enlace: { a: '/ranking', texto: 'Ver el histórico' },
          },
          {
            tipo: 'nuevo',
            sujeto: 'Los más temidos',
            texto:
              'quiénes tienen mejor porcentaje de victorias. Entras con 50 peleas y si atacaste en los últimos 7 días. Está en el histórico.',
            enlace: { a: '/ranking?ver=temidos', texto: 'Ver a los más temidos' },
          },
          {
            tipo: 'nuevo',
            sujeto: 'Nadie los baja',
            texto:
              'quiénes llevan más defensas ganadas seguidas. Si pierdes una, vuelves a cero, y si nadie te ataca en 7 días, sales. Está en el histórico.',
            enlace: { a: '/ranking?ver=invictos', texto: 'Ver quiénes son' },
          },
          {
            tipo: 'nuevo',
            sujeto: 'Los más altos',
            texto:
              'una escalera con los cinco niveles más altos y quiénes están en cada uno. Primero salen los más nuevos. Está en el histórico.',
            enlace: { a: '/ranking?ver=altos', texto: 'Ver la escalera' },
          },
          {
            tipo: 'nuevo',
            sujeto: 'El primero de cada histórico',
            texto:
              'sale en su propio marco: laureles al que más gana, facones al más temido y un escudo al que nadie baja.',
          },
          {
            tipo: 'nuevo',
            texto: 'En el celular pasas de un ranking a otro deslizando con el dedo.',
          },
        ],
      },
      {
        titulo: 'Avisos y mantenimiento',
        puntos: [
          {
            tipo: 'nuevo',
            sujeto: 'Avisos',
            texto:
              'si va a pasar algo que tengas que saber, sale en una franja arriba. La cierras y no vuelve.',
          },
          {
            tipo: 'nuevo',
            sujeto: 'Mantenimiento',
            texto:
              'si paramos el juego un rato, ahora te lo decimos. Cuando vuelve, la página sigue sola.',
          },
          {
            tipo: 'cambio',
            texto:
              'La página de «no existe» y la de mantenimiento tienen su propio dibujo, y se mueve.',
          },
          {
            tipo: 'arreglo',
            texto: 'Si una ficha no carga, ya no dice que el peleón no existe: te deja reintentar.',
          },
          {
            tipo: 'arreglo',
            texto:
              'Al crear un peleón, el aspecto que elegiste ya no se pierde a veces al cambiarle el nombre.',
          },
        ],
      },
    ],
  },
  {
    fecha: '2026-12-29',
    puntos: [
      {
        tipo: 'cambio',
        texto:
          'El menú está más ordenado y ya no cambia según tus peleones. La competencia de hoy y la tabla de siempre están juntas, en «Ranking». Tus logros y las opciones están en «Mi cuenta». Las reglas y las novedades, en «Ayuda». La página principal ahora se llama «Inicio».',
      },
      {
        tipo: 'cambio',
        texto: 'El 2 contra 2 ahora está en «Modos en pruebas», porque todavía puede cambiar.',
      },
      {
        tipo: 'cambio',
        texto:
          'En el computador, el botón «Opina» ahora está abajo a la derecha. En las peleas sale cuando terminan.',
      },
      {
        tipo: 'nuevo',
        texto: 'Las condiciones y el correo para escribirnos están al final de todas las páginas.',
      },
      {
        tipo: 'nuevo',
        texto: 'Al buscar pelea puedes escribir el nombre de alguien y pelearle altiro.',
      },
      { tipo: 'cambio', texto: 'Los rivales siguen saliendo solos, sin tocar «Mostrar más».' },
      {
        tipo: 'cambio',
        texto:
          'La ficha es más corta. Salen las últimas cinco peleas y un botón para verlas todas. El enlace para reclutar también va en un botón.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Ahora hay logros. Son doce, por tus peleas, la competencia, los días seguidos y los reclutas. Lo que ya habías hecho cuenta.',
        enlace: { a: '/mis-logros', texto: 'Ver mis logros' },
      },
      { tipo: 'cambio', texto: 'La página de cada peleón carga más rápido.' },
      {
        tipo: 'arreglo',
        texto: 'Al entrar a un peleón desde el final de la lista, su página se abre desde arriba.',
      },
    ],
  },
  {
    fecha: '2026-12-28',
    puntos: [
      {
        tipo: 'cambio',
        texto:
          'La línea que avanza bajo la pelea ya no te adelanta el final. Sale al pausar o cuando ya la viste.',
      },
      {
        tipo: 'cambio',
        texto:
          'En la competencia de ayer ya no salen los peleones que quedaron fuera porque ya entraban dos tuyos.',
      },
      {
        tipo: 'cambio',
        texto:
          'El ganador anterior de la competencia sale en una línea debajo de la tabla, para no confundirlo con los de hoy.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Al buscar pelea ves a quién ya le ganaste hoy. Puedes repetir, pero no suma en la competencia.',
      },
      {
        tipo: 'cambio',
        texto: '«Al azar» te busca primero a alguien a quien no le hayas ganado hoy.',
      },
      {
        tipo: 'cambio',
        texto:
          'Si te quedan puntos de las armas por repartir, ahora sale en Mis peleones y al elegir rival. Los repartes ahí mismo.',
      },
    ],
  },
  {
    fecha: '2026-12-27',
    categorias: [
      {
        titulo: 'Aspecto',
        puntos: [
          {
            tipo: 'nuevo',
            texto: 'Elige el aspecto de tu peleón al crearlo: cuerpo, cara, pelo y ropa.',
          },
          {
            tipo: 'nuevo',
            texto: 'Los que ya tienes también pueden cambiar, una sola vez. Se hace en su ficha.',
            enlace: { a: '/mis-peleones', texto: 'Ver mis peleones' },
          },
        ],
      },
      {
        titulo: 'La pelea',
        puntos: [
          {
            tipo: 'cambio',
            texto: 'En el celular se ve más grande. Si lo giras, ocupa toda la pantalla.',
          },
          {
            tipo: 'nuevo',
            texto: 'Tócala para pausarla. Con la línea de abajo puedes volver a ver un golpe.',
          },
          {
            tipo: 'cambio',
            texto:
              'En su primer turno, tu peleón ya no cambia ni lanza el arma con la que empieza.',
          },
          { tipo: 'cambio', texto: 'La velocidad que elijas se queda para las próximas.' },
          { tipo: 'cambio', texto: 'Carga más rápido y va más fluida.' },
          { tipo: 'nuevo', texto: 'Cada peleón lleva su nivel en una medalla.' },
          { tipo: 'arreglo', texto: 'Los números de los golpes ya no se tapan entre ellos.' },
          {
            tipo: 'cambio',
            texto:
              'La pelea en texto es más corta y marca el turno que estás viendo. Toca otro para saltar ahí.',
          },
          { tipo: 'nuevo', texto: 'Al final sale la cara de tu peleón, contenta o noqueada.' },
          { tipo: 'cambio', texto: 'El final es más simple. Si perdiste, ahí está «Revancha».' },
        ],
      },
      {
        titulo: 'Competencia',
        puntos: [
          { tipo: 'nuevo', texto: 'Al entrar ves cómo le fue ayer a cada peleón y si hizo podio.' },
          {
            tipo: 'cambio',
            texto:
              'Si tu peleón llega al nivel 9 en el día, pasa a la otra tabla con sus victorias.',
            enlace: { a: '/como-se-juega#competencia', texto: 'Ver las reglas' },
          },
        ],
      },
    ],
  },
  {
    fecha: '2026-12-25',
    titulo: 'Cambio de motor',
    puntos: [
      { tipo: 'nuevo', texto: 'La barra de arriba lleva luces de Navidad hasta el 6 de enero.' },
      {
        tipo: 'arreglo',
        texto:
          'las frases de las peleas ya usan los nombres nuevos, Segundo aire y Levantamuertos.',
      },
      { tipo: 'cambio', texto: 'algunos textos hablan más como acá: celular, computador.' },
    ],
    categorias: [
      {
        titulo: 'Armas',
        puntos: [
          {
            tipo: 'nuevo',
            sujeto: 'Un arma segura',
            texto:
              'todos empiezan a puños. En el nivel 3 te toca un arma por sorpresa, y en el 5 eliges una de dos. Son aparte de la mejora. Si tu peleón ya pasó esos niveles, ya tiene las suyas.',
            enlace: { a: '/como-se-juega#subir', texto: 'Ver qué toca al subir' },
          },
          {
            tipo: 'nuevo',
            sujeto: 'Puntos con cada arma',
            texto:
              'cada arma también te da puntos: 1 las dos primeras y 2 de la tercera en adelante. Tú eliges si suben Aguante, Fuerza, Reflejos o Ritmo. Las que ya tenías también cuentan: reparte sus puntos en la ficha, bajo las cifras.',
          },
          {
            tipo: 'nuevo',
            sujeto: 'Cómo usa sus armas',
            texto:
              'en la armería eliges con cuál empieza y si cambia nunca, a veces o mucho. También puedes marcar los puños, para que los use aunque lleve armas.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Cambiar de arma',
            texto:
              'ya no pierde el turno: saca otra y pega de una vez, un 30\u00a0% más fuerte. Las largas y las pesadas quedan en el suelo al cambiar.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Lanzar',
            texto:
              'de las de mano, antes solo se lanzaba la Hachuela. Ahora se lanzan todas, unas más que otras. Pega más, pero se queda sin ella el resto de la pelea.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Armas rotas',
            texto: 'casi todas se rompen más que antes, así que conviene llevar otra.',
          },
        ],
      },
      {
        titulo: 'Mañas',
        puntos: [
          {
            tipo: 'cambio',
            sujeto: 'Cuántas lleva',
            texto:
              'puede tener muchas, pero lleva hasta 3 al combate, 4 desde el nivel 25 y 5 desde el 50. En la armería eliges cuáles.',
            enlace: { a: '/como-se-juega#subir', texto: 'Ver cómo funciona' },
          },
          {
            tipo: 'nuevo',
            sujeto: 'Si ya tenías de más',
            texto:
              'eliges cuáles se quedan y ganas 3 puntos por cada una que dejes. Hasta que elijas, ese peleón no puede pelear.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Levantamuertos',
            texto: 'cura el 40\u00a0% de la vida. Antes, el 50.',
          },
          { tipo: 'cambio', sujeto: 'Mano Zurda y Callo Viejo', texto: 'bajan de 15 a 12\u00a0%.' },
          { tipo: 'cambio', sujeto: 'Segundo aire', texto: 'da 8 de Ritmo. Antes, 12.' },
          { tipo: 'cambio', sujeto: 'Zancadilla', texto: 'la patada pega el doble.' },
        ],
      },
      {
        titulo: 'Pelea',
        puntos: [
          {
            tipo: 'cambio',
            sujeto: 'Vida',
            texto:
              'todos tienen más, y sube más mientras más nivel tienes, para que las peleas den tiempo a usar varias armas.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Aguante',
            texto: 'cada punto da más vida mientras más nivel tienes. Antes siempre eran 5.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Ritmo',
            texto:
              'los golpes encadenados dependen de la diferencia con tu rival. Si tienes más Ritmo encadenas más, y si él tiene más, menos. Antes contaba solo el tuyo.',
          },
          { tipo: 'cambio', sujeto: 'Puños', texto: 'encadenan más golpes que cualquier arma.' },
        ],
      },
    ],
    cierre: 'Los combates de antes se siguen viendo como fueron.',
  },
  {
    fecha: '2026-12-24',
    puntos: [
      {
        tipo: 'nuevo',
        sujeto: 'Cómo se juega',
        texto:
          'ahora hay una página donde están todas las reglas, con un día de ejemplo para que se entienda.',
        enlace: { a: '/como-se-juega', texto: 'Ver las reglas' },
      },
      {
        tipo: 'nuevo',
        sujeto: 'Competencia del día',
        texto:
          'gana el que gane más peleas en el día. Hay una para los niveles 1 a 8 y otra del 9 para arriba. Solo cuentan las peleas donde atacas tú, y no sirve ganarle dos veces al mismo. El ranking histórico ahora está en su propia página.',
        enlace: { a: '/como-se-juega#competencia', texto: 'Ver cómo funciona' },
      },
      {
        tipo: 'nuevo',
        sujeto: 'Cintas',
        texto:
          'los tres primeros llevan una cinta de oro, plata o bronce todo el día siguiente. También queda en la ficha cuántos podios has hecho.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Experiencia',
        texto:
          'mientras más nivel tenga tu rival, más te da ganarle. Son 2 si tiene un nivel menos que tú, 3 si es de tu nivel, 4 si tiene uno más y 5 si es un gigante. Si pierdes te llevas 2, o 1 si tenía menos nivel que tú.',
        enlace: { a: '/como-se-juega#experiencia', texto: 'Ver la tabla' },
      },
      {
        tipo: 'cambio',
        sujeto: 'Subir de nivel',
        texto:
          'al principio cuesta un poco más. Para pasar del 2 al 3 necesitas 15 de experiencia y del 3 al 4, 20, cinco más que antes. El resto sigue igual.',
      },
      {
        tipo: 'cambio',
        sujeto: 'La pelea gratis',
        texto:
          'si la pierdes te llevas 1 más de experiencia, y ahora se nota al final de la pelea, en arcoíris.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Rival del día',
        texto:
          'si subes de nivel antes de usar la gratis, te toca otro rival, de tu nuevo nivel o uno más.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Pelea al azar',
        texto: 'ahora es el dado que está al lado de «Buscar pelea». También está en Mis peleones.',
      },
      {
        tipo: 'nuevo',
        sujeto: 'Sellos y cintas',
        texto:
          'en el teléfono, toca la racha, la cinta o el puesto de un rival en la arena y te dice qué es. También la racha que te cortaron, en la portada.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Cifras de la ficha',
        texto: 'toca la Vida, la Fuerza o cualquier otra y te dice qué hace.',
      },
      {
        tipo: 'arreglo',
        sujeto: 'Enlace de recuperación',
        texto: 'si tienes cuenta, ya no te pide guardarlo cada vez que creas un peleón.',
      },
    ],
  },
  {
    fecha: '2026-12-23',
    puntos: [
      {
        tipo: 'cambio',
        sujeto: 'Buscar pelea en el móvil',
        texto:
          'los rivales se abren en una ventana encima de donde estés, y arriba ves con qué peleón sales. Al cerrar, con la equis, tocando fuera o yendo atrás, sigues en el mismo sitio de la página.',
      },
      {
        tipo: 'nuevo',
        sujeto: 'Mientras no estabas',
        texto:
          'cuando ya viste quién te atacó, pulsa «Ya lo vi» y la sección se va de la portada hasta que haya ataques nuevos.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Cuentas pendientes',
        texto:
          'en la ficha tienen su propia pizarra, aparte de las rachas, y se distingue de un vistazo a quién le ganas (en oro) y quién te gana (a tiza).',
      },
      {
        tipo: 'arreglo',
        sujeto: 'Ventanas',
        texto: 'al cerrarlas se desvanecen, en vez de desaparecer de golpe.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Reclutar',
        texto:
          'cada recluta sigue dando una pelea diaria más, ahora hasta tres por peleón (antes, seis).',
      },
    ],
  },
  {
    fecha: '2026-12-21',
    puntos: [
      {
        tipo: 'nuevo',
        sujeto: 'Peleas recomendadas',
        texto:
          'la portada te propone hasta tres rivales, a un toque: el gratis de hoy, uno que te debe la revancha y uno que va por delante en la tabla. Si tienes varios peleones, eliges arriba con cuál sales. Al acabar una pelea salen también en la ventana del final, para seguir sin volver a la portada.',
      },
      {
        tipo: 'nuevo',
        sujeto: 'Armas en casa',
        texto:
          'en la armería de tu peleón eliges qué armas lleva al combate. Toca una tuya y quítale la marca de «Llevar al combate» para dejarla en casa; sin ninguna, pelea a puños. Vale cuando ataca, cuando lo atacan y en el 2v2, y solo lo ves tú.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Portada',
        texto:
          'al entrar ves quién te atacó mientras no estabas y puedes pedirle la revancha. La tabla del día lleva caras y cuenta atrás, y el día se resume en números.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Rival del día',
        texto:
          'ahora es siempre de tu nivel o uno por delante. La primera pelea del día contra él no gasta pelea, se puede aunque ya no te queden, y si la pierdes te llevas 2 de experiencia en vez de 1: el final del combate destaca ese punto de más.',
      },
      {
        tipo: 'nuevo',
        sujeto: 'Pestaña de gigantes',
        texto:
          'los que te sacan 2 o 3 niveles tienen su sitio en «Elige rival». Ya no salen entre los rivales de tu nivel ni entre los bots.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Elegir rival en el móvil',
        texto:
          'cada rival se ve en grande, con su nivel, su racha y su puesto del día, su vida y sus cifras frente a las tuyas, y cómo te ha ido contra él. Sus armas, mañas y bichos se abren tocándolos. Deslizas para pasar al siguiente y el botón de abajo pelea contra el que tienes delante. Si prefieres la lista de siempre, se cambia en Opciones.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Elige rival',
        texto:
          'junto a tus cifras salen tu cara y tu nivel, y el «?» del título explica qué es cada tipo de pelea.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Buscar pelea en el ordenador',
        texto:
          'los rivales se abren en una ventana encima de donde estés, sin cambiar de página. Tus cifras quedan abajo, junto al botón de pelear, para comparar.',
      },
      {
        tipo: 'nuevo',
        sujeto: 'Pelea al azar',
        texto:
          'en «A pelear» de la portada, junto a «Buscar pelea»: te lanza contra alguien de tu nivel sin pasar por la lista de rivales. Y si a ninguno de tus peleones le quedan peleas, la portada te invita a hacerte otro.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Portada',
        texto:
          'quien llega ve una pelea en marcha en la Plaza de la Fuente, y el suyo entra a pegarse al ponerle nombre. Debajo, cómo va el juego, lo que te puede tocar, quién gana hoy y las dudas de siempre.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Revancha',
        texto: 'solo la pide quien pierde: si ganas la pelea, no se ofrece.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Combate',
        texto:
          'compartirlo y ver al rival ya no van en texto bajo la escena: están en la ventana del final, junto a la equis.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Opciones',
        texto:
          'están en «Más», en la barra de arriba, desde cualquier página. El pie con los enlaces de consulta queda solo en la portada, y más completo.',
      },
    ],
  },
  {
    fecha: '2026-12-20',
    puntos: [
      {
        tipo: 'arreglo',
        sujeto: 'Ficha',
        texto:
          'en pantallas de 450 a 770 píxeles de ancho, como un móvil en horizontal, el peleón ya no pierde la cabeza en su escenario.',
      },
      {
        tipo: 'arreglo',
        sujeto: 'Armería',
        texto:
          'tu peleón se ve entero al probar una pieza, y si te falta lo dice junto a su nombre. En algunos Android, la barra de pelear ya no deja un hueco vacío debajo.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Carga',
        texto: 'con una conexión lenta, la portada y «Mis peleones» aparecen antes.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Esperas',
        texto: 'mientras llega una página se ve ya su forma, sin que todo salte al cargar.',
      },
    ],
  },
  {
    fecha: '2026-12-19',
    puntos: [
      {
        tipo: 'cambio',
        sujeto: 'Ficha',
        texto:
          'se ordena de nuevo: a un lado el peleón y sus peleas; al otro, sus cifras y sus rachas a tiza, en palotes de bronce, plata u oro. Armas, mañas y bichos van en la armería, donde tu peleón prueba lo que tocas. En la ficha de otro hay un solo «Desafiar», y eliges con cuál de los tuyos.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Ficha en el móvil',
        texto:
          'el botón de pelear va pegado abajo, la barra de arriba se queda a mano y lo que dice cada pieza sale en una hoja abajo, sin taparte la pantalla.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Mis peleones',
        texto:
          'cada peleón se ve de cerca, con sus victorias, derrotas y peleas que le quedan hoy en grande. Si tienes muchos, ves seis y los demás a un toque.',
      },
      {
        tipo: 'cambio',
        sujeto: 'La calle',
        texto:
          '«A pelear» te muestra a quién le toca, y uno más si hace falta. La lista entera está en «Mis peleones».',
      },
    ],
  },
  {
    fecha: '2026-12-16',
    puntos: [
      {
        tipo: 'nuevo',
        sujeto: 'Crear un peleón',
        texto:
          'lo ves en grande mientras escribes su nombre, y si no se te ocurre ninguno, «Proponer uno» te da uno libre. Si ya juegas, está en el botón «Crear otro» de la portada y de Mis peleones.',
      },
      {
        tipo: 'nuevo',
        sujeto: 'Final del combate',
        texto:
          'el resultado sale en una ventana, con la barra de experiencia que avanza y una celebración si subes de nivel. Si la cierras para mirar la escena, «Resultado» la vuelve a abrir. Y si te quedan peleas, «Revancha» te enfrenta otra vez al mismo.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Carteles del combate',
        texto:
          'el del sitio, «¡Camorra!» y el de quien gana se ven nítidos en cualquier pantalla. Del último sale la ventana del final.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Ventanas',
        texto:
          'las novedades, el aviso de peleas y Opina se cierran también con una equis o tocando fuera, y sus botones se quedan a la vista aunque el texto sea largo.',
      },
      {
        tipo: 'cambio',
        texto:
          'Si miras la ficha de un peleón y aún no tienes el tuyo, «Crear el mío» lo crea ahí mismo.',
      },
      {
        tipo: 'arreglo',
        texto: 'El cartel de quien gana ya no le tapa la cara mientras celebra.',
      },
      {
        tipo: 'arreglo',
        texto:
          '«¿Qué hace cada cifra?», «Qué mide cada columna» y «Denunciar este nombre» se aciertan mejor con el dedo, y el botón Opina ya no late si tu equipo pide menos movimiento.',
      },
    ],
  },
  {
    fecha: '2026-12-15',
    puntos: [
      {
        tipo: 'nuevo',
        sujeto: 'Mis peleones',
        texto:
          'vuelven a tener su propia página, con enlace en el menú: todos los tuyos, con lo que le queda por hacer hoy a cada uno.',
      },
      {
        tipo: 'nuevo',
        sujeto: 'Reclutados',
        texto:
          'ahora ves quién ha entrado con tu enlace, no solo cuántos. Están en «Mis peleones» y en la ficha del que los reclutó.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Menú',
        texto:
          'la portada se llama ahora «La calle», y 2v2, Glosario y Novedades se juntan al final, en «Más». Desde la ficha de un peleón tuyo se sube a «Mis peleones» o a «La calle».',
      },
    ],
  },
  {
    fecha: '2026-12-14',
    puntos: [
      {
        tipo: 'nuevo',
        sujeto: 'Hoy en la calle',
        texto:
          'la portada abre con la tabla del día: quién ha ganado más peleas hoy, las peleas que merece la pena ver (batacazos y rachas cortadas) y un solo botón para ir a pelear con el peleón que más peleas tiene por delante. La tabla se cierra a medianoche y vuelve a empezar.',
      },
      {
        tipo: 'nuevo',
        sujeto: 'Días seguidos',
        texto:
          'la portada cuenta cuántos días seguidos llevas peleando. Basta una pelea al día para alargar la racha; si te saltas uno, vuelve a empezar.',
      },
      {
        tipo: 'nuevo',
        sujeto: 'Rival del día',
        texto:
          'cada día, tu peleón tiene un rival de su nivel, el mismo todo el día. Rétale desde la portada: si le ganas, la tabla del día lo marca.',
      },
      {
        tipo: 'cambio',
        sujeto: 'Entrar en tu cuenta',
        texto:
          'si en ese navegador tienes peleones sin cuenta, ahora hay que elegir si pasan a la cuenta o se quedan fuera. Antes se quedaban fuera si no marcabas la casilla, y era fácil perderlos de vista.',
      },
    ],
  },
  {
    fecha: '2026-12-13',
    puntos: [
      {
        tipo: 'arreglo',
        texto:
          'El historial de la ficha ya no se queda en las últimas 20 peleas: «Ver más peleas» trae las anteriores.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Si algo falla en la arena o al subir de nivel, ahora se dice qué ha pasado y junto al botón que lo provocó. Antes cualquier fallo decía «Aquí no pintas nada» o «Nada que elegir», o no se veía.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Con una ventana abierta (novedades, «Opina», el aviso de peleas), la página de detrás ya no se mueve al hacer scroll.',
      },
      {
        tipo: 'arreglo',
        texto:
          'En el 2v2, las parejas que todavía no pueden pelear se alcanzan con el teclado, para leer por qué. El ranking dice cuántos peleones enseña cuando no caben todos, y en el móvil la barra de abajo ya no tapa la fila elegida.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Los enlaces para volver de arriba de cada página se pulsan mejor en el móvil, y el «Opina» de la página de novedades vuelve a tener sus campos bien rotulados.',
      },
    ],
  },
  {
    fecha: '2026-12-11',
    puntos: [
      {
        tipo: 'nuevo',
        texto:
          'Con cinco peleones o más, «Mis peleones» deja buscarlos por nombre y ordenarlos: por jugar (los que tienen una mejora o peleas pendientes, primero), por nivel, nombre, victorias, racha o antigüedad, en un sentido o en el otro. El orden elegido se recuerda.',
      },
      {
        tipo: 'cambio',
        texto:
          'Si a un peleón le queda por elegir la ropa nueva, al abrir su ficha la página baja directamente hasta esa elección.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Quien cae con un arma en la mano la suelta y el arma cae, casi sin girar, y rebota un par de veces en el suelo. Antes daba un saltito hacia arriba y varias vueltas.',
      },
      {
        tipo: 'arreglo',
        texto:
          'En teléfonos chicos, la ficha deja más sitio para ver las cosas: el escenario de arriba ocupa menos, y la tarjeta de «Buscar pelea» ya no te sigue al bajar cuando no quedan peleas.',
      },
    ],
  },
  {
    fecha: '2026-12-10',
    puntos: [
      {
        tipo: 'arreglo',
        texto: 'En guardia, la barba larga ya no tapa el brazo que cruza el pecho.',
      },
    ],
  },
  {
    fecha: '2026-12-09',
    puntos: [
      {
        tipo: 'nuevo',
        texto:
          'Ficha nueva: el peleón está en escena, de frente y respirando, y de vez en cuando se luce; sus bichos, echados a sus pies, respiran y se rascan. Toca un arma y la empuña y la usa; toca una maña y hace su gesto; toca un bicho y se levanta en guardia. Las rachas se llevan a palotes, como en la pared de la taberna, con lo que falta para la mejor marca en sombra. Ahí también están todas las armas, mañas y bichos del juego: lo que aún no tienes, en sombra.',
      },
      {
        tipo: 'cambio',
        texto:
          'En la ficha, las cuentas pendientes hablan a quien mira: en la tuya, «Son tus hijos» y «Te tienen de hijo»; en la de otro, «Son sus hijos» y «Lo tienen de hijo» (o «La tienen de hija»).',
      },
      {
        tipo: 'cambio',
        texto:
          'En la ficha, los bichos miran a su peleón, y si tiene tres, el tercero se echa un poco más adelante para que no se pisen. En la colección de bichos salen de pie.',
      },
      {
        tipo: 'nuevo',
        texto:
          'En la ficha, pasa el ratón por un arma, una maña o un bicho y te dice qué hace, sin tener que tocarlo.',
      },
      {
        tipo: 'cambio',
        texto:
          'Las rachas van en bronce, plata y oro: el sello de racha del ranking y la arena es de bronce a las 3 victorias seguidas, de plata a las 5 y de oro a las 10. En la ficha, los palotes de la racha también.',
      },
    ],
  },
  {
    fecha: '2026-12-08',
    puntos: [
      {
        tipo: 'nuevo',
        texto:
          'Si te quedas sin peleas, puedes pedir que te avisemos cuando vuelvan: a medianoche te llega un aviso al móvil o al ordenador, aunque no tengas Camorra abierto. Actívalo en Opciones o con «Avísame», junto a «Por hoy se acabó». Solo avisa si ese día peleaste.',
      },
      {
        tipo: 'nuevo',
        texto:
          'Los peleones caen con peso: reciben el golpe, se les doblan las rodillas y caen de espaldas. Se quedan tumbados, flojos y con la cara vuelta hacia el cielo, mientras unas estrellitas les dan vueltas sobre la cabeza.',
      },
      {
        tipo: 'nuevo',
        texto: 'Quien cae con un arma en la mano la suelta, y el arma se queda en el suelo.',
      },
      {
        tipo: 'cambio',
        texto: 'Tras el golpe final, el ganador ya no vuelve a su sitio: se queda donde pegó.',
      },
      {
        tipo: 'cambio',
        texto:
          'Al compartir un combate, el enlace ya no dice quién ganó. La vista previa muestra a los peleones de esa pelea, en guardia y frente a frente, con el nivel de cada uno y la pregunta «¿Quién ganó?». El final se descubre viendo la pelea.',
      },
      {
        tipo: 'cambio',
        texto:
          'El enlace para reclutar dice quién reta: su vista previa muestra a tu peleón en guardia frente a una silueta, la de quien lo recibe, y le pregunta «¿Te atreves?».',
      },
      {
        tipo: 'cambio',
        texto:
          'El enlace a la ficha de un peleón también tiene su imagen: él en guardia, con su nivel, sus victorias y sus derrotas. Y las vistas previas se ven mejor cuando WhatsApp las recorta en cuadrado.',
      },
      {
        tipo: 'arreglo',
        texto:
          'En las peleas 2v2, los caídos ya no acaban uno encima del otro, y nadie se queda de pie sobre un caído. Si un peleón cae donde ya hay un bicho caído, el bicho se aparta.',
      },
      {
        tipo: 'arreglo',
        texto:
          'La contra sale de la esquiva: quien contraataca ya no vuelve a su sitio deslizándose ni da pasos en el sitio antes de pegar.',
      },
      {
        tipo: 'arreglo',
        texto:
          'Los combates largos se preparan antes, e «Ir al final» ya no se queda pensando: el tiempo que tardaban crecía mucho más deprisa que la pelea.',
      },
      {
        tipo: 'arreglo',
        texto:
          '«Ver otra vez» te lleva de vuelta a la pelea: la pantalla sube hasta el combate, que antes volvía a empezar arriba, fuera de la vista.',
      },
    ],
  },
  {
    fecha: '2026-12-07',
    titulo: 'Cambio de motor',
    categorias: [
      {
        titulo: 'Estadísticas',
        puntos: [
          {
            tipo: 'cambio',
            sujeto: 'Aguante',
            texto:
              'todos empiezan con más vida y cada punto de Aguante suma un poco menos. Hasta 10 de Aguante tienes más vida que antes; por encima, algo menos.',
          },
          {
            tipo: 'nuevo',
            sujeto: 'Fuerza',
            texto:
              'si tienes más Fuerza que quien te ataca, a veces paras su golpe en seco: un 1\u00a0% más por cada punto que le sacas, hasta un 10\u00a0%. Se suma a Mano Zurda.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Reflejos',
            texto:
              'esquivar depende de la diferencia con tu rival: cada punto de Reflejos que le sacas es un 2,5\u00a0% más de esquivar sus golpes, y cada punto que te saca, un 2,5\u00a0% menos. Antes contaban solo los tuyos.',
          },
          {
            tipo: 'nuevo',
            sujeto: 'Reflejos',
            texto:
              'cuando esquivas, a veces le devuelves el golpe: más cuantos más Reflejos le sacas. Antes solo contraatacaban Revire y las armas largas, que siguen sumando.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Reflejos',
            texto: 'ya no dan golpes encadenados: eso pasa al Ritmo.',
          },
          { tipo: 'cambio', sujeto: 'Ritmo', texto: 'el Brío pasa a llamarse Ritmo.' },
          {
            tipo: 'cambio',
            sujeto: 'Ritmo',
            texto:
              'da ahora los golpes encadenados, que antes salían de los Reflejos: con más Ritmo atacas más a menudo y encadenas más golpes.',
          },
        ],
      },
      {
        titulo: 'Mañas',
        puntos: [
          {
            tipo: 'cambio',
            sujeto: 'Brazo de Fragua',
            texto:
              'tu primer ataque de la pelea hace dos veces y media el daño (antes, el doble). Si te lo esquivan o te lo paran, lo pierdes: antes esperaba al primer golpe que entrara.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Seguidilla',
            texto: 'el Zurriagazo pasa a llamarse Seguidilla.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Seguidilla',
            texto:
              'son tres ataques seguidos, una vez por pelea, y cada uno se esquiva y encadena por su cuenta. Antes era un solo golpe del doble.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Zancadilla',
            texto: 'el Desjarrete pasa a llamarse Zancadilla.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Zancadilla',
            texto:
              'es una patada: un solo golpe a puños, y tu arma ni se gasta ni se rompe. Antes pegabas con el arma.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Zancadilla',
            texto:
              'la patada no se puede esquivar ni contestar, aunque sí parar. El rival sigue perdiendo su siguiente turno y soltando el arma.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Callo Viejo',
            texto:
              'frena un 15\u00a0% de cada golpe que recibes, en vez de 2 puntos fijos. Las armas pesadas lo siguen atravesando.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Resuello',
            texto: 'como sube el Ritmo, ahora también te hace encadenar más golpes.',
          },
        ],
      },
      {
        titulo: 'Armas',
        puntos: [
          { tipo: 'cambio', sujeto: 'Vara de Fresno', texto: 'pega 10 de daño (antes 9).' },
          { tipo: 'cambio', sujeto: 'Hachuela', texto: 'pega 11 de daño (antes 9).' },
          { tipo: 'cambio', sujeto: 'Camote', texto: 'pega 11 de daño (antes 10).' },
          {
            tipo: 'arreglo',
            sujeto: 'Arrojadizas',
            texto:
              'si contraatacas con una en la mano, se la lanzas a quien te atacó. Antes la usabas como si fuera de mano.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Cadencia',
            texto:
              'en el glosario, lo que se llamaba Ritmo en armas y bichos (cada cuánto golpean) pasa a llamarse Cadencia.',
          },
        ],
      },
      {
        titulo: 'Bichos',
        puntos: [
          {
            tipo: 'nuevo',
            sujeto: 'Ritmo',
            texto:
              'los bichos tienen Ritmo, como tu peleón: el Chucho 7, el Mastín 3 y el Jabalí 0. Con él muerden y encadenan mordiscos.',
          },
          {
            tipo: 'cambio',
            sujeto: 'Chucho y Mastín',
            texto: 'muerden un poco más rápido y encadenan más mordiscos que antes.',
          },
        ],
      },
      {
        titulo: 'En pantalla',
        puntos: [
          {
            tipo: 'cambio',
            sujeto: 'Seguidilla',
            texto: 'cada ataque dura su segundo, como un ataque normal.',
          },
          { tipo: 'cambio', sujeto: 'Zancadilla', texto: 'se ve como una patada.' },
          {
            tipo: 'cambio',
            sujeto: 'Estadísticas',
            texto:
              'lo que cuenta cada una al subir de nivel y en el glosario sigue las reglas nuevas.',
          },
        ],
      },
    ],
    cierre: 'Los combates anteriores no cambian: se siguen viendo tal como fueron.',
  },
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
          'En combate los peleones se plantan en guardia, girados hacia el rival, y vuelven a ella después de cada golpe. Cuando reciben uno, la guardia se rompe.',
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

/** Todos los puntos de una entrada, los sueltos y los de cada categoria. */
export function puntosDe(n: Novedad): PuntoNovedad[] {
  return [...(n.puntos ?? []), ...(n.categorias ?? []).flatMap((c) => c.puntos)];
}

const lineaMarkdown = (p: PuntoNovedad): string =>
  `- **${ETIQUETA[p.tipo]}:** ${p.sujeto === undefined ? '' : `_${p.sujeto}:_ `}${p.texto}`;

export function aMarkdown(n: Novedad): string {
  const bloques = [`## ${formatearFecha(n.fecha)}`];
  if (n.titulo !== undefined) bloques.push(`### ${n.titulo}`);
  if (n.puntos !== undefined && n.puntos.length > 0)
    bloques.push(n.puntos.map(lineaMarkdown).join('\n'));
  // Bajo el titulo de la entrada, las categorias bajan un nivel.
  const almohadillas = n.titulo === undefined ? '###' : '####';
  for (const c of n.categorias ?? []) {
    bloques.push(`${almohadillas} ${c.titulo}`, c.puntos.map(lineaMarkdown).join('\n'));
  }
  if (n.cierre !== undefined) bloques.push(n.cierre);
  return bloques.join('\n\n') + '\n';
}
