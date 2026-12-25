import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import {
  ATAQUES_DE_TABLA,
  NIVEL_ARMA_A_ELEGIR,
  NIVEL_ARMA_SORPRESA,
  PELEONES_POR_PERSONA,
  TORNEO_HORA_FINAL,
  TORNEO_MINIMO,
  TORNEO_POR_PERSONA,
  TRAMOS,
  createBrute,
  puntosDeArma,
  xpForLevel,
} from '@camorra/engine';
import { FIGHTS_PER_DAY, MAX_PUPIL_BONUS } from '@camorra/shared';
import { Cara } from '../Cara.js';
import { CUPOS_DE_MANAS, EJEMPLO, EXPERIENCIA, NIVEL_EJEMPLO, TOTAL } from '../reglasDelDia.js';
import { Pagina, useVolverAPortada } from '../ui.js';

/** Los de la tabla, del mas debil al mas fuerte. La cara crece con el nivel (styles.css). */
const RIVALES = ['Eulalia', 'Ramona', 'Nicanor', 'Baltasar'].map((n, i) =>
  createBrute(n, i < 2 ? 'female' : 'male'),
);

const CUANTOS: Record<number, string> = { 2: 'dos', 3: 'tres' };

/**
 * Las reglas del dia a dia: peleas, experiencia, que toca al subir y competencia. Los numeros salen del motor; si
 * cambia una regla, el texto que la cuenta va en el mismo PR.
 */
export function ComoSeJuegaPage() {
  const volver = useVolverAPortada();
  const [bajo, alto] = TRAMOS;
  // El router no baja solo al ancla. Otra vez con las fuentes, que mueven lo de arriba.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '') return;
    let vivo = true;
    const bajar = () => {
      if (vivo) document.getElementById(hash.slice(1))?.scrollIntoView();
    };
    bajar();
    void document.fonts.ready.then(bajar);
    return () => {
      vivo = false;
    };
  }, [hash]);
  return (
    <Pagina
      volver={volver}
      cabecera={{
        titulo: 'Cómo se juega',
        bajada:
          'Cuántas peleas tienes, cuánta experiencia dan, qué te toca al subir y cómo funcionan la competencia y el torneo.',
      }}
    >
      <div className="reglas">
        <nav className="glosario-saltos fila" aria-label="Secciones de las reglas">
          <Link to={{ hash: 'peleas' }}>Peleas</Link>
          <Link to={{ hash: 'experiencia' }}>Experiencia</Link>
          <Link to={{ hash: 'subir' }}>Subir</Link>
          <Link to={{ hash: 'competencia' }}>Competencia</Link>
          <Link to={{ hash: 'torneo' }}>Torneo</Link>
          <Link to={{ hash: 'ejemplo' }}>Ejemplo</Link>
        </nav>

        <section id="peleas">
          <h2>Tus peleas del día</h2>
          <ul>
            <li>
              Tienes {FIGHTS_PER_DAY} peleas al día con cada peleón, y una más por cada recluta,
              hasta {MAX_PUPIL_BONUS}.
            </li>
            <li>Aparte hay una gratis, la primera contra tu rival del día.</li>
            <li>
              A medianoche (hora de Chile) vuelves a tenerlas todas. Las que no usaste no se
              acumulan.
            </li>
          </ul>
        </section>

        <section id="experiencia">
          <h2>La experiencia</h2>
          <p>Mientras más nivel tenga tu rival, más experiencia te da ganarle.</p>
          <table className="reglas-tabla reglas-xp">
            <thead>
              <tr>
                <th scope="col">Tu rival</th>
                <th scope="col">Si ganas</th>
                <th scope="col">Si pierdes</th>
              </tr>
            </thead>
            <tbody>
              {EXPERIENCIA.map((r, i) => {
                const cara = RIVALES[i];
                return (
                  <tr key={r.rival}>
                    <th scope="row">
                      <span className="reglas-rival">
                        {cara !== undefined && (
                          <Cara appearance={cara.appearance} slug={cara.slug} />
                        )}
                        {r.rival}
                      </span>
                    </th>
                    <td className="reglas-cifra">+{r.ganar}</td>
                    <td className="reglas-cifra apagado">+{r.perder}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <ul>
            <li>Si pierdes igual te llevas algo, y si pierdes la gratis te llevas 1 más.</li>
            <li>
              Solo te da experiencia cuando atacas tú. Si te atacan, no ganas ni pierdes nada.
            </li>
            <li>El 2v2 no da experiencia.</li>
          </ul>
          <h3>¿Cuánta necesito para subir?</h3>
          <p>
            Del nivel 1 al 2 necesitas {xpForLevel(1)}, y del 2 al 3, {xpForLevel(2)}. Desde el 3
            son {xpForLevel(3)} por nivel, y del 6 para arriba va subiendo de a poco.
          </p>
        </section>

        <section id="subir">
          <h2>Al subir de nivel</h2>
          <p>Te ofrecen dos mejoras y te quedas con una. Una de las dos siempre es de puntos.</p>
          <ul>
            <li>
              Todos empiezan a puños. En el nivel {NIVEL_ARMA_SORPRESA} te toca un arma por
              sorpresa, y en el {NIVEL_ARMA_A_ELEGIR} eliges una de dos. Son aparte de la mejora.
            </li>
            <li>
              Cada arma también te da puntos: {puntosDeArma({ weapons: [] })} las dos primeras y{' '}
              {puntosDeArma({ weapons: ['', ''] })} de la tercera en adelante. Tú eliges qué sube.
            </li>
          </ul>
          <h3>¿Tengo que usar todas mis armas?</h3>
          <p>
            No. En la armería, que está en la ficha de tu peleón, eliges cuáles lleva. Si lleva dos
            o más, también eliges con cuál empieza y cuánto cambia. Al cambiar, las largas y las
            pesadas quedan en el suelo.
          </p>
          <h3>¿Y las mañas?</h3>
          <p>
            Puede tener muchas, pero no usarlas todas a la vez.{' '}
            {CUPOS_DE_MANAS.map(({ desde, cuantas }, i) =>
              i === 0 ? `Lleva hasta ${cuantas}. ` : `Desde el nivel ${desde} son ${cuantas}. `,
            )}
            El resto queda apagado, y en la armería eliges cuáles.
          </p>
        </section>

        <section id="competencia">
          <h2>La competencia del día</h2>
          <p>Gana el que gane más peleas en el día. Los tres primeros se quedan con el podio.</p>
          <ul>
            <li>
              Hay dos competencias, una para los niveles {bajo.desde} a {bajo.hasta} y otra del{' '}
              {alto.desde} para arriba. Si subes de nivel en el día, sigues en la que empezaste.
            </li>
            <li>Solo cuentan las peleas donde atacas tú. Si te atacan, da lo mismo quién gane.</li>
            <li>
              Cuentan las {ATAQUES_DE_TABLA} primeras y la gratis. Las de los reclutas te dan
              experiencia, pero no sirven para la competencia.
            </li>
            <li>No sirve ganarle dos veces al mismo, cuenta una sola.</li>
            <li>Si tienes varios peleones, entran los {CUANTOS[PELEONES_POR_PERSONA]} mejores.</li>
          </ul>
          <h3>¿Y si hay empate?</h3>
          <p>
            Va primero el que les ganó a rivales más fuertes para su nivel. Si siguen iguales, el
            que perdió menos, y si no, el que llegó antes.
          </p>
          <h3>¿Qué se gana?</h3>
          <p>
            Una cinta de oro, plata o bronce, que se ve todo el día siguiente. También queda en la
            ficha cuántos podios has hecho. No te hace más fuerte, es para lucirla.
          </p>
          <p>
            <Link to="/competencia">Ver la competencia de hoy</Link>
          </p>
        </section>

        <section id="torneo">
          <h2>El torneo diario</h2>
          <p>Si pierdes una pelea, quedas fuera. El que gana la final es el campeón.</p>
          <ul>
            <li>
              Te inscribes hoy y se juega mañana. Puedes inscribir hasta {TORNEO_POR_PERSONA}{' '}
              peleones, de cualquier nivel, y antes de la final no se cruzan entre ellos.
            </li>
            <li>La inscripción vale para un día. Puedes quitarte hasta la medianoche.</li>
            <li>
              Se necesitan {TORNEO_MINIMO} inscritos. Si no se juntan, no se juega y sigues inscrito
              para el día siguiente.
            </li>
            <li>
              Hay una ronda por hora y la final es a las {TORNEO_HORA_FINAL}:00, hora de Chile.
            </li>
            <li>
              Si activas los avisos en <Link to="/opciones">Opciones</Link>, te llega uno en cada
              ronda que juegues.
            </li>
            <li>Cada peleón pelea como estaba a medianoche. Lo que subas en el día no cuenta.</li>
            <li>
              Si faltan rivales en la primera ronda, en cada lado del cuadro pasan directo los de
              menor nivel.
            </li>
            <li>
              No da experiencia, no gasta peleas y no cuenta para la competencia ni las rachas.
            </li>
          </ul>
          <h3>¿Qué se gana?</h3>
          <p>
            La copa. La tiene el campeón hasta que se juegue otra final, y en su ficha quedan
            contadas las que ha ganado. No te hace más fuerte, es para lucirla.
          </p>
          <p>
            <Link to="/torneo">Ver el torneo de hoy</Link>
          </p>
        </section>

        <section id="ejemplo">
          <h2>Un día de ejemplo</h2>
          <p>Tienes un peleón de nivel {NIVEL_EJEMPLO} y un recluta, y usas todas tus peleas.</p>
          <table className="reglas-tabla">
            <thead>
              <tr>
                <th scope="col">Pelea</th>
                <th scope="col">Experiencia</th>
                <th scope="col">Competencia</th>
              </tr>
            </thead>
            <tbody>
              {EJEMPLO.map((p, i) => (
                <tr key={i}>
                  <th scope="row">
                    {p.gano ? 'Le ganas a' : 'Pierdes con'} {p.rival}
                    <span className="reglas-nota">
                      {p.gratis === true ? 'La gratis' : nivelDe(p.diferencia)}
                    </span>
                  </th>
                  <td className="reglas-cifra">+{p.xp}</td>
                  <td>
                    <span className={p.cuenta ? 'reglas-cifra' : 'reglas-cifra apagado'}>
                      {p.cuenta ? '+1' : '0'}
                    </span>
                    {p.porque !== undefined && <span className="reglas-nota">{p.porque}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">En total</th>
                <td className="reglas-cifra">+{TOTAL.xp}</td>
                <td>{TOTAL.victorias} ganadas</td>
              </tr>
            </tfoot>
          </table>
        </section>
      </div>
    </Pagina>
  );
}

const nivelDe = (diferencia: number): string =>
  diferencia === 0
    ? 'De tu nivel'
    : `${Math.abs(diferencia)} ${Math.abs(diferencia) === 1 ? 'nivel' : 'niveles'} ${diferencia > 0 ? 'más' : 'menos'}`;
