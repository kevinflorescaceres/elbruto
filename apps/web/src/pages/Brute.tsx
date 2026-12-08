import { AvisarPeleas } from '../AvisarPeleas.js';
import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import {
  aguanteEnCombate,
  getPet,
  getSkill,
  getWeapon,
  puedeAtacar,
  RACHA_VISIBLE,
  type Gender,
} from '@camorra/engine';
import { SelloRacha } from '../SelloRacha.js';
import { selloDeRacha } from '../rachas.js';
import { segun } from '../genero.js';
import { armaVisible, Fighter } from '../art/Fighter.js';
import { Bicho } from '../art/Bicho.js';
import { Cuenta } from '../Cuenta.js';
import type { BruteProfile } from '@camorra/shared';
import {
  QueHaceCadaCifra,
  Barra,
  Boton,
  BuscarPelea,
  EstadisticasEnCombate,
  Estadistica,
  Pagina,
  record,
  Tarjeta,
  useVolverAPortada,
} from '../ui.js';
import { cuando, RachaCortada, Resultado } from '../historial.js';
import { api, ApiError } from '../api.js';
import { useBrute, useIsMine, useMe } from '../hooks.js';
import { CompartirEnlace } from '../CompartirEnlace.js';
import { NadieAqui } from '../Escenario.js';
import { CrearAqui } from '../CrearPeleon.js';
import { EstrenarRopa } from '../EstrenarRopa.js';
import { describePet, describeSkill, describeWeapon } from '../skillText.js';
import { anclaGlosario, type DesdeFicha, type TipoGlosario } from '../glosario.js';

/** Px por unidad de dibujo del bicho en su chip: el jabali sale a la altura de la letra. */
const ESCALA_CHIP = 0.3;

function Denuncia({ slug, gender }: { slug: string; gender?: Gender }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const report = useMutation({ mutationFn: () => api.report(slug, reason) });
  const problema = `Qué problema hay con ${segun(gender, 'este peleón', 'esta peleona')}`;

  if (report.isSuccess) return <p className="apagado">Denuncia recibida. Gracias.</p>;
  if (!open)
    return (
      <button className="apagado" onClick={() => setOpen(true)}>
        Denunciar este nombre
      </button>
    );

  return (
    <form
      className="fila"
      onSubmit={(e) => {
        e.preventDefault();
        report.mutate();
      }}
    >
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={problema}
        aria-label={problema}
        className="campo-crece"
      />
      <Boton type="submit" disabled={reason.trim().length < 3}>
        Enviar
      </Boton>
    </form>
  );
}

/**
 * Desafiar a un peleon ajeno. El endpoint ya lo admitia: solo exige que el
 * rival exista y que se le pueda atacar (de un nivel menos a tres mas, ver
 * `puedeAtacar`). Lo que faltaba era la forma de
 * decirlo desde la interfaz, que es lo unico que ataba a pelear contra los seis
 * del sorteo.
 */
function Desafio({ rival }: { rival: BruteProfile }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useMe();

  // Solo valen los mios que puedan atacarle: el mio primero, el rival despues.
  const candidatos = (me.data?.brutes ?? [])
    .filter((b) => puedeAtacar(b.level, rival.level))
    .sort((a, b) => b.level - a.level);

  const desafiar = useMutation({
    mutationFn: (mio: string) => api.startFight(mio, rival.slug),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      await queryClient.invalidateQueries({ queryKey: ['brute', rival.slug] });
      await navigate(`/fight/${res.fightId}`);
    },
  });

  if (me.data === undefined) return null;
  if (me.data.brutes.length === 0) {
    return (
      <CrearAqui
        titulo="¿Y tú?"
        aviso={`Para desafiar a ${rival.name} necesitas un peleón. Pon un nombre y lo tienes.`}
      />
    );
  }

  if (candidatos.length === 0) {
    return (
      <Tarjeta hundida>
        <p className="apagado">
          Ninguno de tus peleones puede desafiar a {rival.name}: se pelea contra gente de hasta un
          nivel menos o tres más, y va por el {rival.level}.
        </p>
      </Tarjeta>
    );
  }

  return (
    <Tarjeta hundida>
      <h3>Desafiar a {rival.name}</h3>
      {desafiar.error && (
        <p className="error">
          {desafiar.error instanceof ApiError ? desafiar.error.message : 'No se ha podido pelear'}
        </p>
      )}
      <div className="fila">
        {candidatos.map((mio) => (
          <Boton
            key={mio.slug}
            tipo="principal"
            disabled={desafiar.isPending}
            onClick={() => desafiar.mutate(mio.slug)}
          >
            Con {mio.name}
          </Boton>
        ))}
      </div>
    </Tarjeta>
  );
}

export function BrutePage() {
  const { slug = '' } = useParams();
  const brute = useBrute(slug);
  const { mio: mine, sabido: saberDeQuienEs } = useIsMine(slug);
  const history = useQuery({ queryKey: ['fights', slug], queryFn: () => api.fights(slug) });
  const volver = useVolverAPortada();

  if (brute.isPending)
    return (
      <Pagina>
        <p className="apagado">Cargando…</p>
      </Pagina>
    );
  if (brute.error)
    return (
      <Pagina>
        <NadieAqui titulo="No hay nadie con ese nombre">
          <p className="apagado">O se escribió mal, o ese peleón nunca existió.</p>
          <Link to="/" className="boton">
            Volver al principio
          </Link>
        </NadieAqui>
      </Pagina>
    );

  const b = brute.data;
  const enlaceRecluta = `${window.location.origin}/reclutar/${slug}`;
  // Para que «Volver» del glosario traiga de vuelta a esta ficha.
  const desde: DesdeFicha = { ficha: b.slug, nombre: b.name };

  return (
    <Pagina
      volver={volver}
      cabecera={{
        titulo: b.name,
        bajada: (
          <>
            {/* La experiencia ya va en su barra: aqui sobraba repetida. */}
            Nivel {b.level} · {record(b.wins, b.losses)}
            {b.isBot && ` · ${segun(b.appearance.gender, 'peleón', 'peleona')} de la casa`}
          </>
        ),
      }}
    >
      <Tarjeta className="ficha">
        <div className="ficha-cuerpo">
          <div className="retrato">
            <Fighter
              appearance={b.appearance}
              slug={b.slug}
              weapon={armaVisible(b.weapons)}
              height={170}
            />
          </div>

          <div className="ficha-datos">
            <div className="estadisticas">
              <Estadistica etiqueta="Vida" valor={b.maxHp} />
              <EstadisticasEnCombate brute={b} />
            </div>
            <QueHaceCadaCifra />

            <Barra de={b.xp} entre={b.xpToNextLevel} etiqueta="Experiencia" />

            <RachasFicha b={b} />

            <dl className="equipo">
              <dt>Armas</dt>
              <dd>
                <Equipo
                  desde={desde}
                  vacio="Solo los puños"
                  items={b.weapons.map((id) => {
                    const weapon = getWeapon(id);
                    return {
                      tipo: 'arma',
                      id,
                      key: id,
                      nombre: weapon.name,
                      resumen: describeWeapon(weapon),
                    };
                  })}
                />
              </dd>
              <dt>Mañas</dt>
              <dd>
                <Equipo
                  desde={desde}
                  vacio="Ninguna"
                  items={b.skills.map((id) => {
                    const skill = getSkill(id);
                    return {
                      tipo: 'mana',
                      id,
                      key: id,
                      nombre: skill.name,
                      resumen: describeSkill(skill),
                    };
                  })}
                />
              </dd>
              <dt>Bichos</dt>
              <dd>
                <Equipo
                  desde={desde}
                  vacio="Ninguno"
                  items={b.pets.map((id, i) => {
                    const pet = getPet(id);
                    return {
                      tipo: 'bicho',
                      id,
                      key: `${id}-${i}`,
                      // Dibujado, a su tamano: el chucho mas chico que el jabali.
                      nombre: (
                        <>
                          <Bicho id={id} escala={ESCALA_CHIP} />
                          {pet.name}
                        </>
                      ),
                      resumen:
                        i === b.pets.length - 1 ? (
                          <>
                            {describePet(pet)}
                            <CuentaDeBichos b={b} mio={mine} />
                          </>
                        ) : (
                          describePet(pet)
                        ),
                    };
                  })}
                />
              </dd>
            </dl>
            <p className="equipo-glosario">
              <Link to="/glosario" state={desde}>
                Todas las armas, mañas y bichos
              </Link>
            </p>
          </div>
        </div>
      </Tarjeta>

      {saberDeQuienEs && !mine && <Desafio rival={b} />}

      {mine && b.pendingOutfit && <EstrenarRopa brute={b} />}

      {mine && (
        // En el movil va pegada al pie: lo que se viene a hacer cada dia quedaba
        // debajo del pliegue, tras el retrato y las cifras.
        <Tarjeta className="ficha-accion">
          {/* Mientras se refresca, lo cacheado puede estar viejo: ensenar el boton
              de pelear cuando ya hay mejora pendiente lleva a un 409 sin sentido. */}
          {brute.isFetching ? (
            <p className="apagado">Comprobando…</p>
          ) : b.pendingLevelUp ? (
            <>
              <p>Tienes una mejora sin elegir. Hasta que la elijas no puedes pelear.</p>
              {/* Un enlace con forma de boton, no un boton dentro de un enlace: anidados
                  son dos paradas de tabulador y un lector de pantalla los anuncia dos veces. */}
              <Link to={`/b/${slug}/level-up`} className="boton principal">
                Elegir mejora
              </Link>
            </>
          ) : (
            <>
              {b.fightsLeftToday > 0 ? (
                <p>
                  Te quedan <strong>{b.fightsLeftToday}</strong> peleas hoy.
                </p>
              ) : (
                <p>
                  Por hoy se acabó. Vuelven en{' '}
                  <strong>
                    <Cuenta hasta={b.nextResetAt} />
                  </strong>
                  . <AvisarPeleas modo="boton" />
                </p>
              )}
              <BuscarPelea slug={slug} quedan={b.fightsLeftToday} />
            </>
          )}
        </Tarjeta>
      )}

      {mine && (
        <Tarjeta hundida>
          <h3>Recluta gente</h3>
          <p className="apagado">
            Cada peleón que entre con tu enlace te da <strong>una pelea diaria más</strong>, hasta
            seis. A quien recluta no le cuesta nada.
          </p>
          <code className="enlace-url">{enlaceRecluta}</code>
          <div className="fila enlace-recluta">
            <CompartirEnlace
              url={enlaceRecluta}
              titulo="Camorra"
              texto={`Hazte un peleón en Camorra y pelea contra ${b.name}:`}
              dondeCopiar="de aquí arriba"
            >
              <span className="apagado">
                {b.pupils === 0
                  ? 'Todavía no has reclutado a nadie.'
                  : `${b.pupils} reclutado${b.pupils === 1 ? '' : 's'}.`}
              </span>
            </CompartirEnlace>
          </div>
        </Tarjeta>
      )}

      <h2>Peleas</h2>
      {history.data?.fights.length === 0 && <p className="apagado">Todavía no ha peleado.</p>}
      {history.data !== undefined && history.data.fights.length > 0 && (
        <ul className="historial">
          {history.data.fights.map((fight) => (
            <li key={fight.id}>
              <Link to={`/fight/${fight.id}`}>
                <Resultado gano={fight.won} />
                <span className="historial-rival">
                  contra {fight.opponent.name}{' '}
                  <span className="apagado">(nivel {fight.opponent.level})</span>
                </span>
                {fight.rachaCortada !== null && <RachaCortada racha={fight.rachaCortada} />}
                <span className="historial-rol">{fight.atacaste ? 'Atacó' : 'Defendió'}</span>
                <time dateTime={fight.createdAt}>{cuando(fight.createdAt)}</time>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {/* Denunciar el nombre de tu propio peleon no tiene sentido. */}
      {!mine && (
        <div className="denuncia">
          <Denuncia slug={slug} gender={b.appearance.gender} />
        </div>
      )}
    </Pagina>
  );
}

/** Lo que lleva, con lo que hace al lado. Tocarlo lleva a su entrada del glosario. */
/**
 * Lo que los bichos le han quitado al Aguante, dicho donde estan los bichos: la
 * celda de la cifra no tiene sitio en el movil. Con poco Aguante el bicho cuesta
 * mas de lo que hay, y la cifra se queda en 0 (COMBATE.md §4.8).
 */
function CuentaDeBichos({ b, mio }: { b: BruteProfile; mio: boolean }) {
  if (b.pets.length === 0) return null;
  const queda = aguanteEnCombate(b.endurance, b.pets);
  if (queda === b.endurance) return null;
  const varios = b.pets.length > 1;
  const texto = mio
    ? `(tenías ${b.endurance} de Aguante: ${varios ? 'te dejan' : 'te deja'} en ${queda})`
    : `(tenía ${b.endurance} de Aguante: ${varios ? 'lo dejan' : 'lo deja'} en ${queda})`;
  return <span className="cuenta-bichos">{texto}</span>;
}

function Equipo({
  items,
  vacio,
  desde,
}: {
  items: { tipo: TipoGlosario; id: string; key: string; nombre: ReactNode; resumen: ReactNode }[];
  vacio: string;
  desde: DesdeFicha;
}) {
  if (items.length === 0) return <span className="apagado">{vacio}</span>;
  return (
    <ul className="manas">
      {items.map((item) => (
        <li key={item.key}>
          <Link
            to={`/glosario#${anclaGlosario(item.tipo, item.id)}`}
            state={desde}
            className={item.tipo === 'bicho' ? 'chip chip-enlace chip-bicho' : 'chip chip-enlace'}
          >
            {item.nombre}
          </Link>
          <span className="apagado">{item.resumen}</span>
        </li>
      ))}
    </ul>
  );
}

function ListaRachas({
  titulo,
  filas,
}: {
  titulo: string;
  filas: { name: string; slug: string; racha: number }[];
}) {
  if (filas.length === 0) return null;
  return (
    <>
      <dt>{titulo}</dt>
      <dd>
        <ul>
          {filas.map((f) => (
            <li key={f.slug}>
              <Link to={`/b/${f.slug}`}>{f.name}</Link>{' '}
              <span className="apagado">({Math.abs(f.racha)} seguidas)</span>
            </li>
          ))}
        </ul>
      </dd>
    </>
  );
}

/**
 * Racha actual, mejores marcas y con quien hay cuentas pendientes. Nada para bots.
 * Una fila por dato; la mejor marca solo si supera a la actual.
 */
function RachasFicha({ b }: { b: BruteProfile }) {
  const r = b.rachas;
  if (r === null) return null;
  const ganando = selloDeRacha(b.racha) !== null;
  const perdiendo = b.racha !== null && b.racha <= -RACHA_VISIBLE;
  const actual = b.racha ?? 0;
  const mejorRacha = r.mejorRacha >= RACHA_VISIBLE && r.mejorRacha > actual;
  const matagigantes = r.matagigantes >= RACHA_VISIBLE;
  const mejorMatagigantes =
    r.mejorMatagigantes >= RACHA_VISIBLE && r.mejorMatagigantes > r.matagigantes;
  const hayAlgo =
    ganando ||
    perdiendo ||
    mejorRacha ||
    matagigantes ||
    mejorMatagigantes ||
    r.domina.length > 0 ||
    r.bestiaNegra.length > 0;
  if (!hayAlgo) return null;
  return (
    <dl className="equipo ficha-rachas">
      {(ganando || perdiendo) && (
        <>
          <dt>Racha</dt>
          <dd>
            {ganando ? (
              <SelloRacha racha={b.racha} />
            ) : (
              <span className="apagado">{-actual} derrotas seguidas</span>
            )}
          </dd>
        </>
      )}
      {mejorRacha && (
        <>
          <dt>Mejor racha</dt>
          <dd>{r.mejorRacha} victorias seguidas</dd>
        </>
      )}
      {matagigantes && (
        <>
          <dt>Matagigantes</dt>
          <dd>{r.matagigantes} gigantes tumbados seguidos</dd>
        </>
      )}
      {mejorMatagigantes && (
        <>
          <dt>Mejor matagigantes</dt>
          <dd>{r.mejorMatagigantes} gigantes tumbados seguidos</dd>
        </>
      )}
      <ListaRachas titulo="Domina a" filas={r.domina} />
      <ListaRachas titulo="Bestia negra" filas={r.bestiaNegra} />
    </dl>
  );
}
