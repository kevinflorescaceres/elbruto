import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { Arma, medidaArma } from '../art/Arma.js';
import { Bicho, medidaBicho } from '../art/Bicho.js';
import {
  anclaGlosario,
  avisoAncla,
  desdeFicha,
  gruposManas,
  listaManas,
  tablaArmas,
  tablaBichos,
  type EntradaMana,
  type Fila,
  type Tabla,
} from '../glosario.js';
import { Letrero, Pagina } from '../ui.js';

/** El dibujo del bicho, a la misma escala que en las chapitas de la ficha. */
const ESCALA_BICHO = 0.3;
/** Las armas, a una escala que deja el chuzo largo y la chaira corta sin ensanchar la columna. */
const ESCALA_ARMA = 1.2;

const ARMAS = tablaArmas();
const BICHOS = tablaBichos();
const MANAS = listaManas();

/**
 * El hueco del dibujo, igual en toda la tabla: el del dibujo mas ancho. Asi los
 * nombres empiezan todos a la misma altura aunque el chuzo mida mas que la chaira.
 */
const huecoDibujo = (tabla: Tabla, medida: (id: string) => { ancho: number }, escala: number) =>
  Math.ceil(
    Math.max(...tabla.grupos.flatMap((g) => g.filas).map((f) => medida(f.id).ancho)) * escala,
  );

const HUECO_ARMA = huecoDibujo(ARMAS, medidaArma, ESCALA_ARMA);
const HUECO_BICHO = huecoDibujo(BICHOS, medidaBicho, ESCALA_BICHO);

const cuantas = (tabla: Tabla) => tabla.grupos.reduce((n, g) => n + g.filas.length, 0);

const SECCIONES = [
  { id: 'armas', titulo: 'Armas', cuantas: cuantas(ARMAS) },
  { id: 'manas', titulo: 'Mañas', cuantas: MANAS.length },
  { id: 'bichos', titulo: 'Bichos', cuantas: cuantas(BICHOS) },
] as const;

/**
 * Pone el elemento a la vista. Una fila dentro de una caja que se desplaza sola (la
 * tabla en el movil) va en dos pasos: la caja bajo los saltos y luego la tabla hasta
 * la fila, para que la cabecera de la tabla siga a la vista encima.
 */
function bajarA(el: HTMLElement) {
  const caja = el.closest<HTMLElement>('.glosario-tabla-caja');
  if (caja === null || caja.scrollHeight <= caja.clientHeight) {
    el.scrollIntoView();
    return;
  }
  caja.scrollIntoView();
  // Medido desde dentro del borde de la caja (`clientTop`), o la fila queda bajo la cabecera.
  const cabecera = caja.querySelector('thead')?.offsetHeight ?? 0;
  caja.scrollTop +=
    el.getBoundingClientRect().top - caja.getBoundingClientRect().top - caja.clientTop - cabecera;
}

/** Baja hasta el elemento y le pasa el foco, para que el teclado siga desde ahi. */
function irA(id: string) {
  const el = document.getElementById(id);
  if (el === null) return;
  bajarA(el);
  el.focus({ preventScroll: true });
}

/**
 * Que hace cada arma, mana y bicho. Se llega tocando una chapita de la ficha,
 * con el ancla de la entrada en el hash.
 */
export function GlosarioPage() {
  const { hash, state } = useLocation();
  const desde = desdeFicha(state);
  // `:target` no sirve: la entrada se pinta despues de que el navegador mire el hash,
  // y el router cambia el hash con pushState, que no lo actualiza.
  const marcada = hash.slice(1);
  const aviso = avisoAncla(marcada);

  // El router cambia de pagina sin recargar, y el navegador no baja solo al ancla.
  // Si las fuentes llegan despues, el texto de arriba crece y deja la entrada corta:
  // se vuelve a bajar cuando estan.
  useEffect(() => {
    if (marcada === '') return;
    let vivo = true;
    irA(marcada);
    void document.fonts.ready.then(() => {
      const el = document.getElementById(marcada);
      if (vivo && el !== null) bajarA(el);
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
            {s.titulo} <span className="apagado">{s.cuantas}</span>
          </Link>
        ))}
      </nav>

      {/* Un enlace viejo a algo que ya no esta: se dice, en vez de abrir arriba sin mas. */}
      {aviso !== null && (
        <p className="glosario-aviso" role="status">
          {aviso}
        </p>
      )}

      <Seccion id="armas" titulo="Armas">
        <TablaGlosario tabla={ARMAS} cabecera="Arma" marcada={marcada} />
      </Seccion>

      <Seccion id="manas" titulo="Mañas">
        {/* Pasivas y activas por separado: la etiqueta dentro del titulo se leia como
            parte del nombre («Revire Pasiva»). */}
        {gruposManas().map((g) => (
          <div key={g.titulo} className="glosario-manas">
            <h3>{g.titulo}</h3>
            <p className="apagado glosario-manas-ayuda">{g.ayuda}</p>
            <ul className="glosario-lista">
              {g.manas.map((m) => (
                <Mana key={m.id} mana={m} marcada={anclaGlosario('mana', m.id) === marcada} />
              ))}
            </ul>
          </div>
        ))}
      </Seccion>

      <Seccion id="bichos" titulo="Bichos">
        <TablaGlosario tabla={BICHOS} cabecera="Bicho" marcada={marcada} />
      </Seccion>
    </Pagina>
  );
}

function Seccion({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section id={id} tabIndex={-1} className="glosario-seccion" aria-labelledby={`${id}-titulo`}>
      <Letrero id={`${id}-titulo`}>{titulo}</Letrero>
      {children}
    </section>
  );
}

/**
 * Una fila por arma o bicho, para compararlos de un vistazo. Cada fila es el destino
 * de su ancla: al llegar desde la ficha se ve marcada entre sus vecinas. Encima, plegada,
 * la leyenda de las columnas, que sale de los mismos datos.
 */
function TablaGlosario({
  tabla,
  cabecera,
  marcada,
}: {
  tabla: Tabla;
  cabecera: string;
  marcada: string;
}) {
  const anchoTotal = tabla.columnas.length + 1;
  return (
    <>
      {/* La leyenda, plegada justo encima de la tabla: a mano sin empujar las cifras
          hacia abajo (debajo quedaba lejos de las cabeceras que explica). */}
      <details className="glosario-leyenda-caja">
        <summary>Qué mide cada columna</summary>
        <dl className="glosario-leyenda">
          {tabla.columnas.map((c) => (
            <div key={c.titulo}>
              <dt>{c.titulo}</dt>
              <dd>{c.ayuda}</dd>
            </div>
          ))}
        </dl>
      </details>
      {/* En el movil la tabla no cabe: se desplaza dentro de su caja, con el nombre fijo.
          La caja se enfoca con el teclado para poder moverla con las flechas. */}
      <div
        className="glosario-tabla-caja"
        tabIndex={0}
        role="region"
        aria-label={`Tabla de ${cabecera.toLowerCase()}s`}
      >
        <table className="glosario-tabla">
          <thead>
            <tr>
              <th scope="col">{cabecera}</th>
              {tabla.columnas.map((c) => (
                <th key={c.titulo} scope="col">
                  {c.titulo}
                </th>
              ))}
            </tr>
          </thead>
          {tabla.grupos.map((grupo) => (
            <tbody key={grupo.titulo ?? 'todas'}>
              {grupo.titulo !== null && (
                <tr className="glosario-grupo">
                  <th scope="rowgroup" colSpan={anchoTotal}>
                    {/* La celda ocupa toda la fila y no se puede pegar; el texto si. */}
                    <span>{grupo.titulo}</span>
                  </th>
                </tr>
              )}
              {grupo.filas.map((fila) => (
                <FilaGlosario
                  key={fila.id}
                  fila={fila}
                  marcada={anclaGlosario(fila.tipo, fila.id) === marcada}
                />
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </>
  );
}

function FilaGlosario({ fila, marcada }: { fila: Fila; marcada: boolean }) {
  return (
    <tr
      id={anclaGlosario(fila.tipo, fila.id)}
      tabIndex={-1}
      className={marcada ? 'marcada' : undefined}
    >
      <th scope="row">
        <span
          className="glosario-dibujo"
          style={{ width: `${fila.tipo === 'arma' ? HUECO_ARMA : HUECO_BICHO}px` }}
        >
          {fila.tipo === 'arma' ? (
            <Arma id={fila.id} escala={ESCALA_ARMA} />
          ) : (
            <Bicho id={fila.id} escala={ESCALA_BICHO} />
          )}
        </span>
        {/* La nota va bajo el nombre y no en su columna: es del arma, y la columna
            ensanchaba la tabla hasta salirse de su caja en escritorio. */}
        <span className="glosario-nombre">
          {fila.nombre}
          {fila.notas !== '' && <span className="glosario-notas">{fila.notas}</span>}
        </span>
      </th>
      {fila.valores.map((v, i) => (
        <td key={i}>{v}</td>
      ))}
    </tr>
  );
}

function Mana({ mana, marcada }: { mana: EntradaMana; marcada: boolean }) {
  return (
    <li
      id={anclaGlosario('mana', mana.id)}
      tabIndex={-1}
      className={marcada ? 'glosario-entrada marcada' : 'glosario-entrada'}
    >
      <h4>{mana.nombre}</h4>
      <p className="apagado">{mana.resumen}</p>
    </li>
  );
}
