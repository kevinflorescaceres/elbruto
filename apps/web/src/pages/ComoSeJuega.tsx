import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import {
  ARMA_CAMPEON,
  ATAQUES_DE_TABLA,
  NIVEL_ARMA_A_ELEGIR,
  NIVEL_ARMA_SORPRESA,
  NIVEL_DEL_RECLUTA,
  PELEONES_POR_PERSONA,
  PUNTOS_PRECIO,
  TRAMOS,
  createBrute,
  puntosDeArma,
  xpForLevel,
} from '@camorra/engine';
import { FIGHTS_PER_DAY, MAX_PUPIL_BONUS } from '@camorra/shared';
import { Cara } from '../Cara.js';
import { CUPOS_DE_MANAS, EJEMPLO, EXPERIENCIA, NIVEL_EJEMPLO, TOTAL } from '../reglasDelDia.js';
import { Pagina } from '../ui.js';
import { INICIO } from '../inicio.js';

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
      volver={INICIO}
      cabecera={{
        titulo: 'Cómo se juega',
        bajada:
          'Cuántas peleas tienes, cuánta experiencia dan, qué te toca al subir y cómo funciona la competencia.',
      }}
    >
      <div className="reglas">
        <nav className="glosario-saltos fila" aria-label="Secciones de las reglas">
          <Link to={{ hash: 'crear' }}>Crear</Link>
          <Link to={{ hash: 'peleas' }}>Peleas</Link>
          <Link to={{ hash: 'experiencia' }}>Experiencia</Link>
          <Link to={{ hash: 'subir' }}>Subir</Link>
          <Link to={{ hash: 'competencia' }}>Competencia</Link>
          <Link to={{ hash: 'ejemplo' }}>Ejemplo</Link>
        </nav>

        <section id="crear">
          <h2>Tu peleón</h2>
          <ul>
            <li>Del nombre salen sus estadísticas y su primera maña.</li>
            <li>
              La cara también, pero la puedes elegir tú al crearlo. Es solo aspecto: no cambia cómo
              pelea.
            </li>
            <li>
              Si no la elegiste, después puedes cambiarla una sola vez, desde su ficha. El nombre no
              se cambia.
            </li>
          </ul>
        </section>

        <section id="peleas">
          <h2>Tus peleas del día</h2>
          <ul>
            <li>
              Tienes {FIGHTS_PER_DAY} peleas al día con cada peleón, y una más por cada recluta,
              hasta {MAX_PUPIL_BONUS}.
            </li>
            <li>
              Si ayer quedaste en el podio de la{' '}
              <Link to={{ hash: 'competencia' }}>competencia</Link>, hoy tienes otra más.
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
            o más, también eliges con cuál empieza y cuánto cambia. En su primer turno nunca la
            cambia ni la lanza, salvo que sea de las que solo se lanzan. Al cambiar, las largas y
            las pesadas quedan en el suelo.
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
          <p>
            Gana el que junte más puntos en el día. Cada pelea te da los mismos puntos que
            experiencia, también si pierdes. Los tres primeros se quedan con el podio.
          </p>
          <ul>
            <li>
              Hay dos competencias, una para los niveles {bajo.desde} a {bajo.hasta} y otra del{' '}
              {alto.desde} para arriba. Si subes de nivel y te toca la otra, pasas a esa con los
              puntos que llevas.
            </li>
            <li>Solo cuentan las peleas donde atacas tú. Si te atacan, da lo mismo quién gane.</li>
            <li>
              Cuentan las {ATAQUES_DE_TABLA} primeras y la gratis. Las de los reclutas te dan
              experiencia, pero no sirven para la competencia.
            </li>
            <li>Ganarle a un bot cuenta igual que ganarle a otro jugador.</li>
            <li>
              Si le ganas a uno del podio de hoy o de ayer, son {PUNTOS_PRECIO} puntos más. Esos{' '}
              {PUNTOS_PRECIO} no son experiencia.
            </li>
            <li>El podio de hoy vale desde que hay tres en la tabla.</li>
            <li>Cuando ya le ganaste a uno, no te da más puntos ese día.</li>
            <li>Tienes que ganar al menos una para salir en la tabla.</li>
            <li>Si tienes varios peleones, entran los {CUANTOS[PELEONES_POR_PERSONA]} mejores.</li>
          </ul>
          <h3>¿Y si hay empate?</h3>
          <p>
            Va primero el que ganó más peleas. Si siguen iguales, el que perdió menos, y si no, el
            que llegó antes.
          </p>
          <h3>¿Qué se gana?</h3>
          <p>
            Una cinta de oro, plata o bronce, que se ve todo el día siguiente. También queda en la
            ficha cuántos podios has hecho. Ese día tienes además una pelea más, que da experiencia
            pero no sirve para la competencia.
          </p>
          <p>
            El primero lleva todo el día la {ARMA_CAMPEON.name}, un arma que no se consigue de otra
            forma. Solo la usa cuando lo atacan. Si ataca él, pelea con lo suyo.
          </p>
          <p>
            Si llevas la cinta te van a atacar más, porque ganarte da {PUNTOS_PRECIO} puntos más.
          </p>
          <p>
            <Link to="/competencia">Ver la competencia de hoy</Link>
          </p>
        </section>

        <section id="logros">
          <h2>Los logros</h2>
          <p>
            Son tuyos, no de un peleón. Se ganan peleando, en la competencia, jugando varios días
            seguidos y con reclutas que llegan a nivel {NIVEL_DEL_RECLUTA}. Casi todos tienen varios
            niveles, y queda anotado el día en que ganaste cada uno.
          </p>
          <p>
            No dan premio. Tampoco se pierden, aunque se te corte la racha. Las peleas 2v2 no
            cuentan, y solo tú los ves.
          </p>
          <p>
            <Link to="/mis-logros">Ver mis logros</Link>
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
                    <span className={p.puntos > 0 ? 'reglas-cifra' : 'reglas-cifra apagado'}>
                      {p.puntos > 0 ? `+${p.puntos}` : '0'}
                    </span>
                    {p.precio !== undefined && (
                      <span className="reglas-nota">
                        {p.xp} y {PUNTOS_PRECIO} más, iba primero
                      </span>
                    )}
                    {p.porque !== undefined && <span className="reglas-nota">{p.porque}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">En total</th>
                <td className="reglas-cifra">+{TOTAL.xp}</td>
                <td className="reglas-cifra">{TOTAL.puntos} puntos</td>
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
