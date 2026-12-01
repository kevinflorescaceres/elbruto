import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { Bicho } from '../art/Bicho.js';
import { anclaGlosario, desdeFicha, entradasGlosario, type EntradaGlosario } from '../glosario.js';
import { Pagina } from '../ui.js';

/** El dibujo del bicho, a la misma escala que en las chapitas de la ficha. */
const ESCALA_BICHO = 0.3;

const SECCIONES = [
  { id: 'armas', titulo: 'Armas', clave: 'armas' },
  { id: 'manas', titulo: 'Mañas', clave: 'manas' },
  { id: 'bichos', titulo: 'Bichos', clave: 'bichos' },
] as const;

/** Baja hasta el elemento y le pasa el foco, para que el teclado siga desde ahi. */
function irA(id: string) {
  const el = document.getElementById(id);
  if (el === null) return;
  el.scrollIntoView();
  el.focus({ preventScroll: true });
}

/**
 * Que hace cada arma, mana y bicho. Se llega tocando una chapita de la ficha,
 * con el ancla de la entrada en el hash.
 */
export function GlosarioPage() {
  const entradas = entradasGlosario();
  const { hash, state } = useLocation();
  const desde = desdeFicha(state);
  // `:target` no sirve: la entrada se pinta despues de que el navegador mire el hash,
  // y el router cambia el hash con pushState, que no lo actualiza.
  const marcada = hash.slice(1);

  // El router cambia de pagina sin recargar, y el navegador no baja solo al ancla.
  // Si las fuentes llegan despues, el texto de arriba crece y deja la entrada corta:
  // se vuelve a bajar cuando estan.
  useEffect(() => {
    if (marcada === '') return;
    let vivo = true;
    irA(marcada);
    void document.fonts.ready.then(() => {
      if (vivo) document.getElementById(marcada)?.scrollIntoView();
    });
    return () => {
      vivo = false;
    };
  }, [marcada]);

  return (
    <Pagina
      volver={
        desde === null
          ? { a: '/', texto: 'Volver' }
          : { a: `/b/${desde.ficha}`, texto: `Volver a ${desde.nombre}` }
      }
      cabecera={{
        titulo: 'Glosario',
        bajada:
          'Qué hace cada arma, maña y bicho. Las cifras son las mismas con las que pelea el juego.',
      }}
    >
      <nav className="glosario-saltos fila" aria-label="Secciones del glosario">
        {SECCIONES.map((s) => (
          // Por el router y con el mismo estado: que «Volver» siga llevando a la ficha.
          <Link key={s.id} to={{ hash: s.id }} state={state}>
            {s.titulo} <span className="apagado">{entradas[s.clave].length}</span>
          </Link>
        ))}
      </nav>

      {SECCIONES.map((s) => (
        <section
          key={s.id}
          id={s.id}
          tabIndex={-1}
          className="glosario-seccion"
          aria-labelledby={`${s.id}-titulo`}
        >
          <h2 id={`${s.id}-titulo`}>{s.titulo}</h2>
          <ul className="glosario-lista">
            {entradas[s.clave].map((e) => (
              <Entrada key={e.id} entrada={e} marcada={anclaGlosario(e.tipo, e.id) === marcada} />
            ))}
          </ul>
        </section>
      ))}
    </Pagina>
  );
}

function Entrada({ entrada, marcada }: { entrada: EntradaGlosario; marcada: boolean }) {
  return (
    <li
      id={anclaGlosario(entrada.tipo, entrada.id)}
      tabIndex={-1}
      className={marcada ? 'glosario-entrada marcada' : 'glosario-entrada'}
    >
      <h3>
        {entrada.tipo === 'bicho' && <Bicho id={entrada.id} escala={ESCALA_BICHO} />}
        {entrada.nombre}
      </h3>
      <p className="apagado">{entrada.resumen}</p>
      <dl className="glosario-cifras">
        {entrada.cifras.map(([etiqueta, valor]) => (
          <div key={etiqueta}>
            <dt>{etiqueta}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
