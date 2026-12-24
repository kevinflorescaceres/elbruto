/**
 * Lo que hay bajo el hero para quien llega: como va, lo que te puede tocar, que se cuece hoy
 * y las dudas. Todo sale del motor o del servidor: ni un numero escrito a mano.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  createBrute,
  getWeapon,
  PETS,
  rollLevelUpOptions,
  SKILLS,
  WEAPONS,
  type Brute,
  type LevelUpOption,
} from '@camorra/engine';
import { FIGHTS_PER_DAY } from '@camorra/shared';
import { api } from './api.js';
import { Arma } from './art/Arma.js';
import { Bicho } from './art/Bicho.js';
import { armaVisible, Fighter } from './art/Fighter.js';
import { GOLPE_VIEWBOX, golpeSvg } from './art/golpe.js';
import { FilaRanking } from './FilaRanking.js';
import { Destacadas } from './PortadaDiaria.js';
import { textoTramo, tramoMasMovido } from './portada.js';
import { puntoDe } from './skillText.js';
import { Boton, ESTADISTICAS } from './ui.js';

const ROSCA = createBrute('Rosca la Brava', 'female');
const MATIAS = createBrute('Matías Puñetas', 'male');
const NOMBRES = [
  createBrute('Chirlo de la Cava', 'male'),
  createBrute('Paca Trueno', 'female'),
  createBrute('Nico Latas', 'male'),
];

const NUMEROS = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho'];
const PELEAS = NUMEROS[FIGHTS_PER_DAY] ?? String(FIGHTS_PER_DAY);

/** La primera subida de Rosca en la que el motor le ofrece un arma: un ejemplo de verdad. */
const EJEMPLO = ((): { nivel: number; opciones: [LevelUpOption, LevelUpOption] } | null => {
  for (let nivel = 2; nivel < 40; nivel++) {
    const opciones = rollLevelUpOptions({ ...ROSCA, level: nivel });
    if (opciones[1].type === 'weapon') return { nivel, opciones };
  }
  return null;
})();

function textoOpcion(o: LevelUpOption): { titulo: string; detalle: string } {
  if (o.type === 'weapon') {
    const arma = getWeapon(o.id);
    // Corto: con la descripcion entera, en el movil se salia del recuadro.
    return {
      titulo: arma.name,
      detalle: `${arma.damage} de daño · ${puntoDe(arma.id, ROSCA.weapons)}`,
    };
  }
  if (o.type !== 'stat') return { titulo: '', detalle: '' };
  const titulo = Object.entries(o.gains)
    .map(([campo, n]) => `+${n} de ${ESTADISTICAS.find(([, c]) => c === campo)?.[0] ?? campo}`)
    .join(' y ');
  return { titulo, detalle: 'Se queda para siempre.' };
}

/** Las dos mejoras de una subida, para probarlas: al tocar el arma, Rosca la lleva puesta. */
function EligeMejora() {
  const [elegida, setElegida] = useState(1);
  if (EJEMPLO === null) return null;
  const opcion = EJEMPLO.opciones[elegida];
  return (
    <div className="paso-dibujo paso-mejora">
      <Fighter
        appearance={ROSCA.appearance}
        slug={ROSCA.slug}
        weapon={opcion?.type === 'weapon' ? armaVisible([opcion.id]) : undefined}
        height={150}
      />
      <div className="paso-opciones" role="group" aria-label="Ejemplo de mejora">
        {EJEMPLO.opciones.map((o, i) => {
          const { titulo, detalle } = textoOpcion(o);
          return (
            <button
              key={titulo}
              type="button"
              className="boton tarjeta-boton"
              aria-pressed={i === elegida}
              onClick={() => setElegida(i)}
            >
              {titulo}
              <br />
              <span className="apagado">{detalle}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const golpe = golpeSvg(ROSCA, MATIAS);

function ComoVa() {
  return (
    <section className="llegada-bloque" aria-labelledby="como-va">
      <h2 id="como-va">Cómo va</h2>
      <ol className="pasos">
        <li>
          <div className="paso-dibujo paso-nombres">
            {NOMBRES.map((b: Brute) => (
              <figure key={b.slug}>
                <Fighter appearance={b.appearance} slug={b.slug} height={130} />
                <figcaption>{b.name}</figcaption>
              </figure>
            ))}
          </div>
          <h3>Lo creas</h3>
          <p>
            Del nombre salen su cara, sus estadísticas y su primera maña. Otro nombre, otro peleón.
          </p>
        </li>
        <li>
          <div className="paso-dibujo">
            {/* Rutas y colores nuestros: ningun texto del jugador. */}
            <svg
              viewBox={GOLPE_VIEWBOX}
              height={170}
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: golpe.chispa + golpe.encaja + golpe.pega }}
            />
          </div>
          <h3>Buscas pelea</h3>
          <p>
            Eliges rival y miras cómo se apañan: el combate va solo. Tienes {PELEAS} peleas al día y
            vuelven a medianoche.
          </p>
        </li>
        <li>
          <EligeMejora />
          <h3>Sube de nivel</h3>
          <p>Te ofrecen dos mejoras y te quedas con una. La suerte propone; tú decides.</p>
        </li>
      </ol>
      <p className="llegada-reglas">
        <Link to="/como-se-juega">Ver todas las reglas</Link>
      </p>
    </section>
  );
}

/** Que se vea variedad: cortas, largas, pesadas y de tirar. */
const ESCAPARATE = [
  'cuchillos',
  'jifero',
  'hachuela',
  'banqueta',
  'porra',
  'botija',
  'garrafa',
  'tranca',
  'chuzo',
];

function LoQueToca() {
  return (
    <section className="llegada-banda" aria-labelledby="lo-que-toca">
      <div className="llegada-bloque">
        <div className="banda-texto">
          <h2 id="lo-que-toca">Empieza a puños. Ya le tocará algo.</h2>
          <p>
            Hay {WEAPONS.length} armas, {SKILLS.length} mañas y {PETS.length} bichos que pelean a su
            lado. Salen al subir de nivel, y cuáles te ofrecen no lo eliges tú.
          </p>
          <p>
            <Link to="/glosario">Ver qué hace cada cosa</Link>
          </p>
        </div>
        <ul className="escaparate">
          {ESCAPARATE.map((id) => (
            <li key={id}>
              <Arma id={id} escala={2.1} />
              <span>{getWeapon(id).name}</span>
            </li>
          ))}
          {PETS.map((p) => (
            <li key={p.id}>
              <Bicho id={p.id} escala={1.15} />
              <span>{p.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Con menos ganadores que estos, la tabla del dia parece vacia: sale la de siempre. */
const MINIMO = 3;
const FILAS = 5;

/** La tabla del dia; con poca gente todavia, la de siempre. Si no hay nada, no sale. */
function HoyEnLaCalle() {
  const hoy = useQuery({ queryKey: ['hoy'], queryFn: api.hoy });
  const tablas = useQuery({ queryKey: ['rankings'], queryFn: api.rankings });
  const tramo = tramoMasMovido(tablas.data?.tramos ?? []);
  const deHoy = tramo?.filas ?? [];
  const conHoy = deHoy.length >= MINIMO;
  const siempre = useQuery({
    queryKey: ['ranking'],
    queryFn: api.ranking,
    enabled: tablas.isFetched && !conHoy,
  });
  const esperando = hoy.isPending || tablas.isPending || (!conHoy && siempre.isPending);
  const filas = (conHoy ? deHoy : (siempre.data?.brutes ?? [])).slice(0, FILAS);
  if (!esperando && filas.length === 0) return null;
  return (
    <section className="llegada-hoy" aria-labelledby="hoy-llegada" aria-busy={esperando}>
      <h2 id="hoy-llegada">{conHoy ? 'Hoy en la calle' : 'Los más temidos'}</h2>
      <p>
        {tramo !== undefined && conHoy
          ? `Estos van ganando hoy: ${textoTramo(tramo).toLowerCase()}.`
          : 'Los que más lejos han llegado. Todos empezaron con un nombre.'}
      </p>
      <div className="rk-panel">
        {filas.map((fila) => (
          <FilaRanking key={fila.slug} fila={fila} mia={false} dato={conHoy ? 'dia' : 'record'} />
        ))}
      </div>
      {hoy.data !== undefined && <Destacadas destacadas={hoy.data.destacadas.slice(0, 1)} />}
      <p>
        {conHoy ? (
          <Link to="/competencia">Ver la competencia</Link>
        ) : (
          <Link to="/ranking">Ver ranking</Link>
        )}
      </p>
    </section>
  );
}

function Preguntas() {
  return (
    <section className="llegada-preguntas" aria-labelledby="preguntas">
      <h2 id="preguntas">Antes de que preguntes</h2>
      <details>
        <summary>¿Cuesta algo?</summary>
        <p>No. No se compra ni se vende nada, y no hay publicidad.</p>
      </details>
      <details>
        <summary>¿Hace falta cuenta?</summary>
        <p>
          No. Este navegador recuerda tus peleones. La cuenta es opcional y sirve para jugar en
          otros dispositivos.
        </p>
      </details>
      <details>
        <summary>¿Cómo no lo pierdo?</summary>
        <p>
          Al crearlo te damos un enlace de recuperación. Guárdalo, o hazte una cuenta: sin uno de
          los dos, si borras las cookies no hay forma de recuperarlo.
        </p>
      </details>
      <details>
        <summary>¿Es todo suerte?</summary>
        <p>
          La pelea sí va sola. Lo tuyo es elegir rival y quedarte con una mejora en cada nivel: de
          ahí sale si va de rápido, de bruto o con un jabalí al lado.
        </p>
      </details>
      <details>
        <summary>¿Quién puede verlo?</summary>
        <p>
          Cualquiera con el enlace: el nombre, la ficha y los combates son públicos. No uses nombres
          de personas reales. Lo demás, en <Link to="/legal">Condiciones y privacidad</Link>.
        </p>
      </details>
      <details>
        <summary>¿Puedo cambiarle el nombre?</summary>
        <p>No: de él sale el peleón. Elígelo con ganas.</p>
      </details>
      <details>
        <summary>¿Qué significa «beta»?</summary>
        <p>
          Que las reglas aún cambian y puede fallar algo. Cada cambio se cuenta en{' '}
          <Link to="/novedades">Novedades</Link>.
        </p>
      </details>
    </section>
  );
}

export function Llegada({ conRanking, alCrear }: { conRanking: boolean; alCrear: () => void }) {
  return (
    <>
      <ComoVa />
      <LoQueToca />
      <div className={conRanking ? 'llegada-bloque llegada-pareja' : 'llegada-bloque'}>
        {conRanking && <HoyEnLaCalle />}
        <Preguntas />
      </div>
      <section className="llegada-cierre">
        <h2>En la plaza falta el tuyo.</h2>
        <Boton tipo="principal" onClick={alCrear}>
          Ponerle nombre
        </Boton>
      </section>
    </>
  );
}
