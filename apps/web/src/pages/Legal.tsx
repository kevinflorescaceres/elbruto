import { Pagina } from '../ui.js';
import { INICIO } from '../inicio.js';

/** Textos exigidos por plan.md §11 antes de publicar. */
export function LegalPage() {
  return (
    <Pagina volver={INICIO} cabecera={{ titulo: 'Condiciones y privacidad' }}>
      <h2>Qué es esto</h2>
      <p>
        Un juego de peleas automáticas. Escribes un nombre, se genera un peleón y se enfrenta solo a
        los de otra gente. No se compra ni se vende nada.
      </p>

      <h2>Qué guardamos</h2>
      <p>
        Para jugar no hace falta registrarse. Al entrar se crea una cookie con un identificador
        aleatorio que sirve para reconocer cuáles son tus peleones. Es la única cookie que ponemos:
        no hay publicidad ni seguimiento, ni aquí ni entre sitios. En el servidor solo se guarda un
        resumen criptográfico de ese identificador, nunca el valor en claro.
      </p>
      <p>
        Además, tu navegador guarda algunas cosas en su propio almacenamiento, sin enviárnoslas: tus
        opciones, la última novedad que viste, si ya viste el aviso de «Opina», el último aviso que
        cerraste y los enlaces de recuperación que todavía no has confirmado haber guardado. Se
        borran al borrar los datos de este sitio en tu navegador.
      </p>
      <p>
        La cuenta es opcional y sirve para jugar con tus peleones en otros dispositivos. Si la
        creas, guardamos tu correo y un resumen criptográfico de tu contraseña, nunca la contraseña
        en sí. El correo solo lo usamos para mandarte los enlaces de acceso que tú pidas, a través
        de Resend, el servicio que los envía. Para borrar tu cuenta, escribe a{' '}
        <a href="mailto:camorra@florescaceres.cl">camorra@florescaceres.cl</a>.
      </p>
      <p>
        Además guardamos lo que creas: el nombre de tus peleones, sus estadísticas y sus combates.
        También tus logros y el día en que los ganaste, que solo ves tú. Los perfiles y los combates
        son <strong>públicos</strong>: cualquiera con el enlace puede verlos.
      </p>
      <p>
        Si activas los avisos de peleas, guardamos la dirección de avisos de ese navegador. Los
        avisos pasan por el servicio de notificaciones de tu navegador (Google, Mozilla o Apple). Se
        borra al desactivarlos o al borrar tus datos.
      </p>
      <p>
        Tu dirección IP la usamos solo para frenar abusos: limitar cuántas peticiones, peleones o
        denuncias llegan desde una misma dirección. Queda en los registros técnicos del servidor y,
        si denuncias un peleón o nos mandas una opinión, se guarda junto a ella. Con las opiniones
        guardamos también la página desde la que escribes, el tamaño de la pantalla, el navegador y
        el contacto, si nos lo das. El texto de la opinión y la página nos llegan además al celular
        a través de ntfy.sh, un servicio de avisos; el contacto no.
      </p>
      <p>
        Cuando ves una pelea, anotamos cuánto tardó en cargar, qué tan fluida fue y cómo es tu
        pantalla. Sirve para saber en qué celulares el juego va lento. No anotamos quién eres, tu IP
        ni qué pelea viste.
      </p>
      <p>
        La web pasa por Cloudflare, que la protege de ataques y la sirve. Como cualquier
        intermediario, ve tu IP y las páginas que pides. Las letras de la web se sirven desde aquí
        mismo, sin pedirlas a Google ni a nadie.
      </p>
      <p>
        Si no tienes cuenta, borras la cookie y no guardaste el enlace de recuperación, pierdes el
        acceso a tus peleones. No hay forma de recuperarlos: no sabemos quién eres.
      </p>

      <h2>Nombres</h2>
      <p>
        El nombre lo eliges tú. No uses nombres de personas reales, marcas registradas ni personajes
        ajenos, ni nada insultante. Podemos renombrar o borrar cualquier peleón que incumpla esto,
        sin aviso previo.
      </p>
      <p>
        Desde la ficha de cualquier peleón hay un enlace para denunciarlo. También puedes
        escribirnos directamente.
      </p>

      <h2>Retiradas y contacto</h2>
      <p>
        Si eres titular de un derecho y un contenido de aquí lo vulnera, o quieres que borremos un
        peleón, escríbenos y lo atendemos:
      </p>
      <p>
        <a href="mailto:camorra@florescaceres.cl">
          <strong>camorra@florescaceres.cl</strong>
        </a>
      </p>

      <h2>Sin garantías</h2>
      <p>
        El servicio se ofrece tal cual. Puede caerse, cambiar o cerrar en cualquier momento, y los
        datos podrían perderse. Es un proyecto pequeño, no un servicio con soporte.
      </p>

      <h2>Inspiración</h2>
      <p>
        Las mecánicas se inspiran en los juegos de combate automático por turnos. Todo el contenido
        —nombres, textos y dibujos— es original de este proyecto y no procede de ningún otro juego.
      </p>
    </Pagina>
  );
}
