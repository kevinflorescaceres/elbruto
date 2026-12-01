import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { Bicho } from '../art/Bicho.js';
import {
  anclaGlosario,
  desdeFicha,
  listaManas,
  tablaArmas,
  tablaBichos,
  type EntradaMana,
  type Fila,
  type Tabla,
} from '../glosario.js';
import { Pagina } from '../ui.js';

/** El dibujo del bicho, a la misma escala que en las chapitas de la ficha. */
const ESCALA_BICHO = 0.3;

const ARMAS = tablaArmas();
const BICHOS = tablaBichos();
const MANAS = listaManas();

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
  const cabecera = caja.querySelector('thead')?.offsetHeight ?? 0;
  caja.scrollTop += el.getBoundingClientRect().top - caja.getBoundingClientRect().top - cabecera;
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

      <Seccion id="armas" titulo="Armas">
        <TablaGlosario tabla={ARMAS} cabecera="Arma" marcada={marcada} />
      </Seccion>

      <Seccion id="manas" titulo="Mañas">
        <ul className="glosario-lista">
          {MANAS.map((m) => (
            <Mana key={m.id} mana={m} marcada={anclaGlosario('mana', m.id) === marcada} />
          ))}
        </ul>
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
      <h2 id={`${id}-titulo`}>{titulo}</h2>
      {children}
    </section>
  );
}

/**
 * Una fila por arma o bicho, para compararlos de un vistazo. Cada fila es el destino
 * de su ancla: al llegar desde la ficha se ve marcada entre sus vecinas. Debajo, la
 * leyenda de las columnas, que sale de los mismos datos: primero las cifras, luego como leerlas.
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
  const filas = tabla.grupos.flatMap((g) => g.filas);
  const conNotas = filas.some((f) => f.notas !== '');
  const anchoTotal = tabla.columnas.length + (conNotas ? 2 : 1);
  return (
    <>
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
              {conNotas && <th scope="col">Notas</th>}
            </tr>
          </thead>
          {tabla.grupos.map((grupo) => (
            <tbody key={grupo.titulo ?? 'todas'}>
              {grupo.titulo !== null && (
                <tr className="glosario-grupo">
                  <th scope="rowgroup" colSpan={anchoTotal}>
                    {grupo.titulo}
                  </th>
                </tr>
              )}
              {grupo.filas.map((fila) => (
                <FilaGlosario
                  key={fila.id}
                  fila={fila}
                  conNotas={conNotas}
                  marcada={anclaGlosario(fila.tipo, fila.id) === marcada}
                />
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <dl className="glosario-leyenda" aria-label="Cómo se lee la tabla">
        {tabla.columnas.map((c) => (
          <div key={c.titulo}>
            <dt>{c.titulo}</dt>
            <dd>{c.ayuda}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function FilaGlosario({
  fila,
  conNotas,
  marcada,
}: {
  fila: Fila;
  conNotas: boolean;
  marcada: boolean;
}) {
  return (
    <tr
      id={anclaGlosario(fila.tipo, fila.id)}
      tabIndex={-1}
      className={marcada ? 'marcada' : undefined}
    >
      <th scope="row">
        {fila.tipo === 'bicho' && <Bicho id={fila.id} escala={ESCALA_BICHO} />}
        {fila.nombre}
      </th>
      {fila.valores.map((v, i) => (
        <td key={i}>{v}</td>
      ))}
      {conNotas && <td className="glosario-notas">{fila.notas}</td>}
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
      <h3>
        {mana.nombre} <span className="glosario-tipo">{mana.tipo}</span>
      </h3>
      <p className="apagado">{mana.resumen}</p>
    </li>
  );
}
