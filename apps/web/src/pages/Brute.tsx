import { AvisarPeleas } from '../AvisarPeleas.js';
import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import {
  ARMA_CAMPEON,
  aguanteEnCombate,
  armasQueLleva,
  cupoDeManas,
  manasActivas,
  getPet,
  getSkill,
  getWeapon,
  llevaArmaDeCampeon,
  PETS,
  puedeAtacar,
  SKILLS,
  WEAPONS,
  type Gender,
} from '@camorra/engine';
import { segun } from '../genero.js';
import { armaVisible, Fighter } from '../art/Fighter.js';
import { Bicho } from '../art/Bicho.js';
import { Arma } from '../art/Arma.js';
import type { Gesto } from '../escenaFicha.js';
import { Cinta } from '../Cinta.js';
import { textoPodios, textoVecesPrimero } from '../competencia.js';
import { Cuenta } from '../Cuenta.js';
import { MAX_PUPIL_BONUS, type BruteProfile, type FightSummary } from '@camorra/shared';
import {
  Barra,
  Boton,
  BuscarPelea,
  EstadisticasEnCombate,
  Estadistica,
  Pagina,
  record,
  useTapadaEntera,
} from '../ui.js';
import { cuando, RachaCortada, Resultado } from '../historial.js';
import { RachasFicha } from '../RachasFicha.js';
import { Esqueleto } from '../Esqueleto.js';
import { api, ApiError } from '../api.js';
import { FRESCO_DEL_HTML, useBrute, useIsMine, useMe } from '../hooks.js';
import { ReclutasDe } from '../Reclutas.js';
import { CompartirEnlace } from '../CompartirEnlace.js';
import { NadieAqui } from '../Escenario.js';
import { CambiarAspecto } from '../CambiarAspecto.js';
import { CrearAqui } from '../CrearPeleon.js';
import { Modal, useCerrarModalYa } from '../Modal.js';
import {
  ComoLasUsa,
  CuantasLleva,
  FalloAlGuardar,
  LlevarArma,
  LlevarMana,
  useManejo,
} from '../manejo.js';
import { RepartirPuntos } from '../RepartirPuntos.js';
import { describePet, describeSkill, describeWeapon } from '../skillText.js';
import { anclaGlosario, type DesdeFicha } from '../glosario.js';
import { INICIO } from '../inicio.js';

// El escenario lleva Pixi: se baja aparte, y hasta entonces se ve el retrato quieto.
const EscenaFichaLienzo = lazy(() =>
  import('../EscenaFicha.js').then((m) => ({ default: m.EscenaFichaLienzo })),
);

/** Px por unidad de dibujo de las piezas del armero y de los bichos de la perrera. */
const ESCALA_ARMERO = 1.7;
const ESCALA_PERRERA = 0.9;

/** Lo que tiene, delante: entre lo que falta habia que ir a buscarlo. */
const primeroLoSuyo = <T extends { id: string }>(catalogo: readonly T[], suyo: string[]): T[] => [
  ...catalogo.filter((x) => suyo.includes(x.id)),
  ...catalogo.filter((x) => !suyo.includes(x.id)),
];

function Denuncia({ slug, gender }: { slug: string; gender?: Gender }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const report = useMutation({ mutationFn: () => api.report(slug, reason) });
  const problema = `Qué problema hay con ${segun(gender, 'este peleón', 'esta peleona')}`;

  if (report.isSuccess) return <p className="apagado">Denuncia recibida. Gracias.</p>;
  if (!open)
    return (
      <button className="apagado denunciar" onClick={() => setOpen(true)}>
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

/** Si un peleon mio puede pelear ahora: con peleas hoy y sin mejora por elegir. */
const puedePelear = (b: BruteProfile) => b.fightsLeftToday > 0 && !b.pendingLevelUp;

/**
 * Desafiar a un peleon ajeno. El endpoint ya lo admitia: solo exige que el
 * rival exista y que se le pueda atacar (de un nivel menos a tres mas, ver
 * `puedeAtacar`). Un solo boton: con varios peleones que puedan, se elige con
 * cual debajo (un boton por peleon llenaba la ficha de botones iguales).
 */
function Desafio({ rival }: { rival: BruteProfile }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useMe();
  const [creando, setCreando] = useState(false);
  const [eligiendo, setEligiendo] = useState(false);
  const [elegido, setElegido] = useState<string | null>(null);

  // Solo valen los mios que puedan atacarle: el mio primero, el rival despues.
  const candidatos = (me.data?.brutes ?? [])
    .filter((b) => puedeAtacar(b.level, rival.level))
    .sort((a, b) => b.level - a.level);

  const desafiar = useMutation({
    mutationFn: (mio: string) => api.startFight(mio, rival.slug),
    onSuccess: async (res, mio) => {
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      await queryClient.invalidateQueries({ queryKey: ['hoy'] });
      await queryClient.invalidateQueries({ queryKey: ['rankings'] });
      for (const slug of [rival.slug, mio]) {
        await queryClient.invalidateQueries({ queryKey: ['brute', slug] });
        await queryClient.invalidateQueries({ queryKey: ['fights', slug] });
      }
      await navigate(`/fight/${res.fightId}`);
    },
  });

  if (me.data === undefined) return null;
  // Sin peleon: un boton como el de pelear, y el formulario en el modal.
  if (me.data.brutes.length === 0) {
    return (
      <div className="ficha-accion quieta ficha-crear">
        <Boton tipo="principal" onClick={() => setCreando(true)}>
          Crear el mío
        </Boton>
        <p className="ficha-con">Para desafiar a {rival.name}, hazte uno.</p>
        <Modal
          abierto={creando}
          alCerrar={() => setCreando(false)}
          titulo="Tu peleón"
          bajada={`Con él ya puedes desafiar a ${rival.name}.`}
          foco="campo"
        >
          <CrearAqui titulo={null} aviso={null} />
        </Modal>
      </div>
    );
  }

  if (candidatos.length === 0) {
    return (
      <p className="ficha-accion quieta apagado">
        Ninguno de tus peleones puede desafiar a {rival.name}: se pelea contra gente de hasta un
        nivel menos o tres más, y va por el {rival.level}.
      </p>
    );
  }

  // Por defecto, el primero que pueda pelear ahora; si ninguno puede, el primero.
  const mio =
    candidatos.find((c) => c.slug === elegido) ?? candidatos.find(puedePelear) ?? candidatos[0];
  if (mio === undefined) return null;

  return (
    <div className="ficha-accion ficha-desafio">
      {desafiar.error && (
        <p className="error">
          {desafiar.error instanceof ApiError ? desafiar.error.message : 'No se ha podido pelear'}
        </p>
      )}
      <Boton
        tipo="principal"
        disabled={desafiar.isPending || !puedePelear(mio)}
        onClick={() => desafiar.mutate(mio.slug)}
      >
        Desafiar
      </Boton>
      {candidatos.length > 1 ? (
        <button
          type="button"
          className="ficha-con"
          aria-haspopup="dialog"
          onClick={() => setEligiendo(true)}
        >
          con <strong>{mio.name}</strong>
          <span aria-hidden="true"> ▾</span>
          <span className="solo-lector"> (cambiar)</span>
        </button>
      ) : (
        <p className="ficha-con">
          con <strong>{mio.name}</strong>
        </p>
      )}
      {!puedePelear(mio) && (
        <p className="ficha-con-aviso">
          {mio.pendingManas
            ? 'Tiene que elegir sus mañas.'
            : mio.pendingLevelUp
              ? 'Tiene una mejora sin elegir.'
              : 'No le quedan peleas hoy.'}
        </p>
      )}
      <Modal
        abierto={eligiendo}
        alCerrar={() => setEligiendo(false)}
        titulo={`¿Con quién desafías a ${rival.name}?`}
        className="modal-hoja"
        pie={<DesafiarCon mio={mio} alDesafiar={() => desafiar.mutate(mio.slug)} />}
      >
        <fieldset className="elegir-peleon">
          <legend className="solo-lector">Tus peleones que pueden desafiarle</legend>
          {candidatos.map((c) => (
            <label key={c.slug} className="elegir-peleon-opcion">
              <input
                type="radio"
                name="desafiar-con"
                value={c.slug}
                checked={c.slug === mio.slug}
                onChange={() => setElegido(c.slug)}
              />
              <span className="elegir-peleon-nombre">{c.name}</span>
              <span className="elegir-peleon-dato">
                nivel {c.level} ·{' '}
                {c.pendingLevelUp
                  ? 'mejora sin elegir'
                  : c.fightsLeftToday === 0
                    ? 'sin peleas hoy'
                    : `${c.fightsLeftToday} ${c.fightsLeftToday === 1 ? 'pelea' : 'peleas'} hoy`}
              </span>
            </label>
          ))}
        </fieldset>
      </Modal>
    </div>
  );
}

/** El boton del pie de la hoja: cierra la hoja y desafia con el elegido. */
function DesafiarCon({ mio, alDesafiar }: { mio: BruteProfile; alDesafiar: () => void }) {
  const cerrar = useCerrarModalYa();
  return (
    <Boton
      tipo="principal"
      disabled={!puedePelear(mio)}
      onClick={() => {
        cerrar();
        alDesafiar();
      }}
    >
      Desafiar con {mio.name}
    </Boton>
  );
}

type Seleccion =
  | { tipo: 'arma'; id: string; tiene: boolean }
  | { tipo: 'mana'; id: string; tiene: boolean }
  | { tipo: 'bicho'; id: string; tiene: boolean; indice: number };

const PESTANAS = [
  { id: 'arma', titulo: 'Armas' },
  { id: 'mana', titulo: 'Mañas' },
  { id: 'bicho', titulo: 'Bichos' },
] as const;

type Pestana = (typeof PESTANAS)[number]['id'];

/** Las que se ven sin abrir la lista entera, que alargaba la ficha varias pantallas. */
const PELEAS_EN_LA_FICHA = 5;

function Historial({ peleas }: { peleas: FightSummary[] }) {
  return (
    <ul className="historial">
      {peleas.map((fight) => (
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
  );
}

export function BrutePage() {
  const { slug = '' } = useParams();
  const brute = useBrute(slug, true, FRESCO_DEL_HTML);
  const { mio: mine, sabido: saberDeQuienEs } = useIsMine(slug);
  const history = useInfiniteQuery({
    queryKey: ['fights', slug],
    queryFn: ({ pageParam }) => api.fights(slug, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (ultima) => ultima.nextCursor ?? undefined,
    staleTime: FRESCO_DEL_HTML,
  });
  const peleas = history.data?.pages.flatMap((p) => p.fights) ?? [];
  // El boton se desactiva al cargar (y desaparece si no quedan mas): el foco iria a <body>.
  // Se lleva a la primera pelea nueva, que es donde sigue la lectura.
  const [enfocarPelea, setEnfocarPelea] = useState<number | null>(null);
  const verMasPeleas = async () => {
    const antes = peleas.length;
    await history.fetchNextPage();
    setEnfocarPelea(antes);
  };
  useEffect(() => {
    if (enfocarPelea === null) return;
    document
      .querySelectorAll<HTMLAnchorElement>('.peleas-modal .historial li > a')
      [enfocarPelea]?.focus();
    setEnfocarPelea(null);
  }, [enfocarPelea, peleas.length]);
  // Que esta abierto se guarda en la entrada del navegador: al volver de ver una pelea, la
  // lista sigue ahi. Asi se repasan varias sin abrirla cada vez.
  const { state } = useLocation();
  const navigate = useNavigate();
  const todasLasPeleas = (state as { todasLasPeleas?: boolean } | null)?.todasLasPeleas === true;
  const verTodas = (abierta: boolean) =>
    void navigate('.', {
      replace: true,
      state: { ...(state as object | null), todasLasPeleas: abierta },
    });
  const [reclutando, setReclutando] = useState(false);
  const [armeria, setArmeria] = useState(false);
  // Se pide al abrir la armeria: en la ficha no se ve.
  const manejo = useManejo(slug, mine && armeria);
  const tapada = useTapadaEntera();
  const [cambiandoAspecto, setCambiandoAspecto] = useState(false);
  const [pestana, setPestana] = useState<Pestana>('arma');
  const pestanas = useRef<(HTMLButtonElement | null)[]>([]);
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null);
  const [gesto, setGesto] = useState<{ g: Gesto; vez: number } | null>(null);

  if (brute.isPending)
    return (
      <Pagina ancha esperando volver={INICIO}>
        <Esqueleto forma="ficha" />
      </Pagina>
    );
  // Solo un 404 dice que no existe: con un corte, decirlo haria creer que se perdio.
  if (brute.error instanceof ApiError && brute.error.status === 404)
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
  // Si ya se habia cargado y falla al ponerse al dia, se queda la que hay.
  if (brute.data === undefined)
    return (
      <Pagina>
        <h1>No se ha podido cargar el peleón</h1>
        <div className="fila">
          <Boton tipo="principal" onClick={() => void brute.refetch()}>
            Reintentar
          </Boton>
          <Link to="/">Volver al principio</Link>
        </div>
      </Pagina>
    );

  const b = brute.data;
  const enlaceRecluta = `${window.location.origin}/reclutar/${slug}`;
  // Para que «Volver» del glosario traiga de vuelta a esta ficha.
  const desde: DesdeFicha = { ficha: b.slug, nombre: b.name };
  const enMano = armaVisible(b.weapons)?.id ?? 'punos';
  // En la armeria del dueno, el muneco va con lo que lleva de verdad al combate.
  const enElProbador =
    armaVisible(
      mine && manejo.manejo !== undefined
        ? armasQueLleva({ weapons: b.weapons, manejo: manejo.manejo })
        : b.weapons,
    )?.id ?? 'punos';
  const bichosDistintos = new Set(b.pets).size;
  const podios = b.podios === null ? null : textoPodios(b.podios);
  const vecesPrimero = textoVecesPrimero(b.vecesPrimero);

  const tocar = (s: Seleccion) => {
    // El fallo al guardar es de la pieza de antes.
    manejo.olvidarFallo();
    setSeleccion(s);
    if (!s.tiene || s.tipo === 'bicho') return;
    const g: Gesto = { tipo: s.tipo, id: s.id };
    setGesto((antes) => ({ g, vez: (antes?.vez ?? 0) + 1 }));
  };
  // El bicho elegido (si es suyo) se pone de pie mientras siga elegido.
  const bichoEnPie = seleccion?.tipo === 'bicho' && seleccion.tiene ? seleccion.indice : null;
  const elegido = (tipo: Seleccion['tipo'], id: string) =>
    seleccion !== null && seleccion.tipo === tipo && seleccion.id === id;

  const cambiarPestana = (p: Pestana) => {
    setPestana(p);
    setSeleccion(null);
    manejo.olvidarFallo();
  };
  // Las pestanas, con flechas (patron de pestanas de la ARIA): una sola parada de tabulador.
  const flechas = (e: KeyboardEvent, i: number) => {
    const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (paso === 0) return;
    e.preventDefault();
    const j = (i + paso + PESTANAS.length) % PESTANAS.length;
    const siguiente = PESTANAS[j];
    if (siguiente === undefined) return;
    cambiarPestana(siguiente.id);
    pestanas.current[j]?.focus();
  };

  // El nombre lo lleva el escenario entero: el retrato de dentro no se anuncia otra vez.
  const retrato = (
    <span className="escena-retrato" aria-hidden>
      <Fighter
        appearance={b.appearance}
        slug={b.slug}
        weapon={armaVisible(b.weapons)}
        height={300}
      />
    </span>
  );

  // Desafiar o pelear: en escritorio, junto al nombre; en el movil, en una barra al pie.
  const acciones = (
    <>
      {saberDeQuienEs && !mine && <Desafio rival={b} />}

      {mine && (
        // Sin peleas ni mejora no hay nada que hacer: no se pega al pie, que en un
        // movil chico robaba sitio para un boton apagado.
        <div
          className={
            !brute.isFetching && !b.pendingLevelUp && b.fightsLeftToday === 0
              ? 'ficha-accion quieta'
              : 'ficha-accion'
          }
        >
          {/* Mientras se refresca, lo cacheado puede estar viejo: ensenar el boton
                de pelear cuando ya hay mejora pendiente lleva a un 409 sin sentido. */}
          {brute.isFetching ? (
            <p className="apagado">Comprobando…</p>
          ) : b.pendingLevelUp ? (
            <>
              <p>
                {b.pendingManas
                  ? `Tienes ${b.skills.length} mañas y ahora caben ${cupoDeManas(b.level)}. Hasta que elijas cuáles se quedan no puedes pelear.`
                  : 'Tienes una mejora sin elegir. Hasta que la elijas no puedes pelear.'}
              </p>
              {/* Un enlace con forma de boton, no un boton dentro de un enlace: anidados
                    son dos paradas de tabulador y un lector de pantalla los anuncia dos veces. */}
              <Link to={`/b/${slug}/level-up`} className="boton principal">
                {b.pendingManas ? 'Elegir mañas' : 'Elegir mejora'}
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
        </div>
      )}
    </>
  );

  // Con armas y sin marcarlos no cuentan: encendidos parecia que si.
  const punosSinMarcar =
    mine && b.weapons.length > 0 && manejo.manejo !== undefined && manejo.manejo.punos !== true;
  const armas = (
    <>
      {mine && <ComoLasUsa brute={b} {...manejo} />}
      {mine && <CuantasLleva de="armas" brute={b} {...manejo} />}
      <ul className="armero">
        <li>
          <button
            type="button"
            className={`pieza-armero tiene${punosSinMarcar ? ' en-casa' : ''}`}
            aria-pressed={elegido('arma', 'punos')}
            aria-describedby="pista-arma-punos"
            onClick={() => tocar({ tipo: 'arma', id: 'punos', tiene: true })}
          >
            <span className="pieza-dibujo">
              <Arma id="punos" escala={ESCALA_ARMERO} />
            </span>
            <span className="pieza-nombre">
              Puños
              {punosSinMarcar && <span className="pieza-en-casa">Solo sin arma</span>}
            </span>
          </button>
          <Pista id="pista-arma-punos" texto={describeWeapon(getWeapon('punos'))} />
        </li>
        {/* No es suya: ni se deja en casa ni cuenta entre las que tiene. */}
        {llevaArmaDeCampeon(b.cinta) && (
          <li>
            <button
              type="button"
              className="pieza-armero tiene"
              aria-pressed={elegido('arma', ARMA_CAMPEON.id)}
              aria-describedby="pista-arma-campeon"
              onClick={() => tocar({ tipo: 'arma', id: ARMA_CAMPEON.id, tiene: true })}
            >
              <span className="pieza-dibujo">
                <Arma id={ARMA_CAMPEON.id} escala={ESCALA_ARMERO} />
              </span>
              <span className="pieza-nombre">
                {ARMA_CAMPEON.name}
                <span className="pieza-en-casa">Solo si lo atacan</span>
              </span>
            </button>
            <Pista id="pista-arma-campeon" texto={describeWeapon(ARMA_CAMPEON)} />
          </li>
        )}
        {primeroLoSuyo(WEAPONS, b.weapons).map((w) => {
          const tiene = b.weapons.includes(w.id);
          const enCasa = mine && tiene && (manejo.manejo?.enCasa.includes(w.id) ?? false);
          return (
            <li key={w.id}>
              <button
                type="button"
                className={`pieza-armero ${tiene ? 'tiene' : 'falta'}${enCasa ? ' en-casa' : ''}`}
                aria-pressed={elegido('arma', w.id)}
                aria-describedby={`pista-arma-${w.id}`}
                onClick={() => tocar({ tipo: 'arma', id: w.id, tiene })}
              >
                <span className="pieza-dibujo">
                  <Arma id={w.id} escala={ESCALA_ARMERO} />
                </span>
                <span className="pieza-nombre">
                  {w.name}
                  {!tiene && <span className="solo-lector"> (no la tiene)</span>}
                  {enCasa && <span className="pieza-en-casa">En casa</span>}
                </span>
              </button>
              <Pista id={`pista-arma-${w.id}`} texto={describeWeapon(w)} />
            </li>
          );
        })}
      </ul>
    </>
  );

  const prendidas =
    mine && manejo.manejo !== undefined ? manasActivas({ ...b, manejo: manejo.manejo }) : b.skills;
  const manas = (
    <>
      {mine && <CuantasLleva de="manas" brute={b} {...manejo} />}
      <ul className="baraja">
        {primeroLoSuyo(SKILLS, b.skills).map((sk) => {
          const tiene = b.skills.includes(sk.id);
          const apagada = tiene && !prendidas.includes(sk.id);
          return (
            <li key={sk.id}>
              <button
                type="button"
                className={`naipe ${tiene ? 'tiene' : 'falta'}${apagada ? ' en-casa' : ''}`}
                aria-pressed={elegido('mana', sk.id)}
                aria-describedby={`pista-mana-${sk.id}`}
                onClick={() => tocar({ tipo: 'mana', id: sk.id, tiene })}
              >
                <span className="naipe-palo">{sk.type === 'pasiva' ? 'Pasiva' : 'Activa'}</span>
                <span className="naipe-nombre">{sk.name}</span>
                {apagada && <span className="pieza-en-casa">Apagada</span>}
                {!tiene && <span className="solo-lector"> (no la tiene)</span>}
              </button>
              <Pista id={`pista-mana-${sk.id}`} texto={describeSkill(sk)} />
            </li>
          );
        })}
      </ul>
    </>
  );

  const bichos = (
    <>
      <ul className="perrera">
        {PETS.map((p) => {
          const cuantos = b.pets.filter((id) => id === p.id).length;
          const tiene = cuantos > 0;
          return (
            <li key={p.id}>
              <button
                type="button"
                className={tiene ? 'pieza-armero tiene' : 'pieza-armero falta'}
                aria-pressed={elegido('bicho', p.id)}
                aria-describedby={`pista-bicho-${p.id}`}
                onClick={() =>
                  tocar({ tipo: 'bicho', id: p.id, tiene, indice: b.pets.indexOf(p.id) })
                }
              >
                <span className="pieza-dibujo">
                  <Bicho id={p.id} escala={ESCALA_PERRERA} />
                </span>
                <span className="pieza-nombre">
                  {p.name}
                  {cuantos > 1 && ` ×${cuantos}`}
                  {!tiene && <span className="solo-lector"> (no lo tiene)</span>}
                </span>
              </button>
              <Pista id={`pista-bicho-${p.id}`} texto={describePet(p)} />
            </li>
          );
        })}
      </ul>
      <CuentaDeBichos b={b} mio={mine} />
    </>
  );

  const cuentaDe: Record<Pestana, [number, number]> = {
    arma: [b.weapons.length, WEAPONS.length],
    mana: [b.skills.length, SKILLS.length],
    bicho: [bichosDistintos, PETS.length],
  };

  // Lo que tiene y lo que le falta, en un modal con pestanas: en la ficha solo queda
  // el boton que lo abre, con las cuentas.
  const modalArmeria = (
    <Modal
      abierto={armeria}
      alCerrar={() => {
        setArmeria(false);
        manejo.olvidarFallo();
        setSeleccion(null);
        setGesto(null);
      }}
      titulo="Armería"
      bajada={mine ? undefined : `Lo que tiene ${b.name} y lo que le falta.`}
      className="modal-hoja armeria-modal"
    >
      <div className="pestanas" role="tablist" aria-label="Armería">
        {PESTANAS.map((p, i) => (
          <button
            key={p.id}
            ref={(el) => {
              pestanas.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`pestana-${p.id}`}
            aria-selected={pestana === p.id}
            aria-controls={`panel-${p.id}`}
            tabIndex={pestana === p.id ? 0 : -1}
            className="pestana"
            onClick={() => cambiarPestana(p.id)}
            onKeyDown={(e) => flechas(e, i)}
          >
            {p.titulo}{' '}
            <span className="pestana-cuenta">
              {cuentaDe[p.id][0]}/{cuentaDe[p.id][1]}
            </span>
          </button>
        ))}
      </div>
      <div
        className="armeria-panel"
        role="tabpanel"
        id={`panel-${pestana}`}
        aria-labelledby={`pestana-${pestana}`}
      >
        {pestana === 'arma' ? armas : pestana === 'mana' ? manas : bichos}
      </div>
      {/* El probador: el peleon, en chico, hace el gesto de lo que se toca. El de la
          ficha queda tapado por el modal, y se pausa mientras tanto. */}
      <div className="armeria-pie">
        <div className="escena armeria-probador" aria-hidden="true">
          {armeria && (
            <Suspense fallback={<div className="escena-lienzo">{retrato}</div>}>
              <EscenaFichaLienzo
                appearance={b.appearance}
                slug={b.slug}
                name={b.name}
                arma={enElProbador}
                pets={b.pets}
                gesto={gesto}
                bichoEnPie={bichoEnPie}
                retrato={retrato}
                sinLetrero
              />
            </Suspense>
          )}
        </div>
        <div className="armeria-elegido">
          <Cartela
            seleccion={seleccion}
            desde={desde}
            mio={mine}
            vacia={
              mine && pestana === 'arma' && b.weapons.length > 0
                ? 'Toca un arma para ver qué hace y elegir si la lleva.'
                : mine && pestana === 'mana' && b.skills.length > 0
                  ? 'Toca una maña para ver qué hace y elegir si la lleva.'
                  : 'Toca una pieza para ver qué hace.'
            }
          />
          {/* Sin armas, los punos no son una eleccion. */}
          {mine && seleccion?.tipo === 'arma' && seleccion.tiene && b.weapons.length > 0 && (
            <LlevarArma id={seleccion.id} {...manejo} />
          )}
          {mine && seleccion?.tipo === 'mana' && seleccion.tiene && (
            <LlevarMana id={seleccion.id} brute={b} {...manejo} />
          )}
          {mine && <FalloAlGuardar {...manejo} />}
        </div>
      </div>
    </Modal>
  );

  const recluta = mine && (
    <section aria-labelledby="recluta-titulo">
      <h2 className="rotulo" id="recluta-titulo">
        Recluta gente
      </h2>
      <button
        type="button"
        className="ficha-armeria"
        aria-haspopup="dialog"
        onClick={() => setReclutando(true)}
      >
        <span className="ficha-armeria-cifras">
          {b.pupils === 0 ? (
            <span>
              <b>+1</b> pelea diaria por recluta
            </span>
          ) : (
            <>
              <span>
                <b>{b.pupils}</b> {b.pupils === 1 ? 'recluta' : 'reclutas'}
              </span>
              <span>
                <b>+{Math.min(b.pupils, MAX_PUPIL_BONUS)}</b>{' '}
                {b.pupils === 1 ? 'pelea diaria' : 'peleas diarias'}
              </span>
            </>
          )}
        </span>
        <span className="ficha-armeria-ver">Reclutar ›</span>
      </button>
      <Modal
        abierto={reclutando}
        alCerrar={() => setReclutando(false)}
        titulo="Recluta gente"
        className="modal-hoja"
      >
        <p>
          Pásale este enlace a alguien. Por cada peleón que entre con él tienes{' '}
          <strong>una pelea más al día</strong>, hasta {MAX_PUPIL_BONUS}.
        </p>
        <p className="apagado">A quien entra no le quita nada, empieza igual que todos.</p>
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
        {b.pupils > 0 && <ReclutasDe slug={b.slug} />}
      </Modal>
    </section>
  );

  // Denunciar el nombre de tu propio peleon no tiene sentido. Discreta: en el pie.
  const denuncia = !mine && <Denuncia slug={slug} gender={b.appearance.gender} />;

  return (
    <Pagina
      ancha
      pie={denuncia}
      volver={INICIO}
      // Solo los tuyos cuelgan de «Mis peleones»: la de un rival vuelve a la portada.
      ruta={mine ? [INICIO, { a: '/mis-peleones', texto: 'Mis peleones' }] : undefined}
      pestana={b.name}
    >
      <div className="ficha-a">
        {/* Dos columnas que no se miden una a otra: el peleon y lo que ha peleado a
            la izquierda; su nombre, la accion del dia y sus numeros a la derecha. En el
            movil las columnas se deshacen y cada pieza toma su orden. */}
        <div className="ficha-col">
          <div
            className="escena ficha-escena"
            role="img"
            aria-label={segun(b.appearance.gender, 'Retrato del peleón', 'Retrato de la peleona')}
          >
            <Suspense fallback={<div className="escena-lienzo">{retrato}</div>}>
              <EscenaFichaLienzo
                appearance={b.appearance}
                slug={b.slug}
                name={b.name}
                arma={enMano}
                pets={b.pets}
                gesto={null}
                bichoEnPie={null}
                retrato={retrato}
                pausado={armeria || tapada || cambiandoAspecto || reclutando || todasLasPeleas}
              />
            </Suspense>
          </div>

          <section className="ficha-peleas" aria-labelledby="peleas-titulo">
            <h2 className="rotulo" id="peleas-titulo">
              Peleas
            </h2>
            {history.data !== undefined && peleas.length === 0 && (
              <p className="apagado">Todavía no ha peleado.</p>
            )}
            {peleas.length > 0 && <Historial peleas={peleas.slice(0, PELEAS_EN_LA_FICHA)} />}
            {peleas.length > PELEAS_EN_LA_FICHA && (
              <button
                type="button"
                className="boton-texto"
                aria-haspopup="dialog"
                onClick={() => verTodas(true)}
              >
                Ver todas las peleas
              </button>
            )}
          </section>
        </div>

        <div className="ficha-col">
          <div className="ficha-titulo">
            <div className="ficha-ident">
              <h1>{b.name}</h1>
              <p className="ficha-bajada">
                Nivel {b.level}
                {b.rank !== null && ` · puesto ${b.rank}`} · {record(b.wins, b.losses)}
                {b.isBot && ` · ${segun(b.appearance.gender, 'peleón', 'peleona')} de la casa`}
              </p>
              {(b.cinta !== null || podios !== null || vecesPrimero !== null) && (
                <p className="ficha-premios">
                  <Cinta cinta={b.cinta} />
                  {llevaArmaDeCampeon(b.cinta) && (
                    <span>Hoy, si lo atacan, se defiende con la {ARMA_CAMPEON.name}</span>
                  )}
                  {podios !== null && <span>Podios: {podios}</span>}
                  {vecesPrimero !== null && <span>{vecesPrimero}</span>}
                </p>
              )}
            </div>

            <div className="ficha-pelear">{acciones}</div>
          </div>

          <section className="ficha-cifras" aria-labelledby="cifras-titulo">
            <h2 className="rotulo" id="cifras-titulo">
              Cifras
            </h2>
            <div className="pizarra pizarra-cifras">
              <Estadistica
                etiqueta="Vida"
                valor={b.maxHp}
                explica="Los golpes que aguanta: si llega a cero, pierde. Sube con el Aguante y con el nivel."
              />
              <EstadisticasEnCombate brute={b} explicadas />
            </div>
            {mine && b.puntosPorRepartir > 0 && <RepartirPuntos brute={b} />}
          </section>

          <section className="ficha-xp" aria-labelledby="xp-titulo">
            <div className="ficha-xp-cab">
              <h2 className="rotulo" id="xp-titulo">
                Experiencia
              </h2>
              <span>
                {b.xp} de {b.xpToNextLevel} para el nivel {b.level + 1}
              </span>
            </div>
            <Barra de={b.xp} entre={b.xpToNextLevel} etiqueta="Experiencia" sinCabecera />
          </section>

          <section className="ficha-armeria-sec" aria-labelledby="armeria-titulo">
            <h2 className="rotulo" id="armeria-titulo">
              Armería
            </h2>
            <button
              type="button"
              className="ficha-armeria"
              aria-haspopup="dialog"
              onClick={() => setArmeria(true)}
            >
              <span className="ficha-armeria-cifras">
                <span>
                  <b>{b.weapons.length}</b>/{WEAPONS.length} armas
                </span>
                <span>
                  <b>{b.skills.length}</b>/{SKILLS.length} mañas
                </span>
                <span>
                  <b>{bichosDistintos}</b>/{PETS.length} bichos
                </span>
              </span>
              <span className="ficha-armeria-ver">
                Ver<span className="solo-lector"> la armería</span> ›
              </span>
            </button>
          </section>

          <RachasFicha b={b} mio={mine} />
          {recluta}
          {mine && <CambiarAspecto key={b.slug} brute={b} alAbrir={setCambiandoAspecto} />}
        </div>
      </div>
      {modalArmeria}
      <Modal
        abierto={todasLasPeleas}
        alCerrar={() => verTodas(false)}
        titulo={`Peleas de ${b.name}`}
        className="modal-hoja peleas-modal"
      >
        <Historial peleas={peleas} />
        {history.hasNextPage && (
          <Boton onClick={() => void verMasPeleas()} disabled={history.isFetchingNextPage}>
            {history.isFetchingNextPage ? 'Cargando…' : 'Ver más peleas'}
          </Boton>
        )}
      </Modal>
    </Pagina>
  );
}

/**
 * El resumen de una pieza, al pasar el raton o al llegar con el teclado: para mirar
 * lo que tiene sin tocar pieza por pieza. En pantallas tactiles no sale: ahi tocar
 * ya lo explica en la cartela.
 */
function Pista({ id, texto }: { id: string; texto: string }) {
  return (
    <span className="pista" id={id} role="tooltip">
      {texto}
    </span>
  );
}

/**
 * Lo elegido, dicho al pie de la armeria: su nombre, que hace y, si no lo tiene,
 * que aun le falta. Se anuncia al lector de pantalla al cambiar.
 */
function Cartela({
  seleccion,
  desde,
  mio,
  vacia,
}: {
  seleccion: Seleccion | null;
  desde: DesdeFicha;
  mio: boolean;
  vacia: string;
}) {
  if (seleccion === null)
    return (
      <p className="cartela cartela-vacia" aria-live="polite">
        {vacia}
      </p>
    );

  const { nombre, resumen, ancla } = (() => {
    if (seleccion.tipo === 'arma') {
      const w = getWeapon(seleccion.id);
      return {
        nombre: w.name,
        resumen: describeWeapon(w),
        ancla: seleccion.id === 'punos' ? null : anclaGlosario('arma', w.id),
      };
    }
    if (seleccion.tipo === 'mana') {
      const sk = getSkill(seleccion.id);
      return { nombre: sk.name, resumen: describeSkill(sk), ancla: anclaGlosario('mana', sk.id) };
    }
    const p = getPet(seleccion.id);
    return { nombre: p.name, resumen: describePet(p), ancla: anclaGlosario('bicho', p.id) };
  })();

  return (
    <div
      className={seleccion.tiene ? 'cartela abierta' : 'cartela abierta cartela-falta'}
      aria-live="polite"
    >
      <div className="cartela-cabecera">
        <p className="cartela-nombre">{nombre}</p>
        {/* Corto, para que quepa junto al nombre tambien en el movil. */}
        {!seleccion.tiene && <p className="cartela-aviso">{mio ? 'Te falta' : 'Le falta'}</p>}
      </div>
      <p className="cartela-resumen">
        {/* Las frases de las armas no acaban en punto: sin el, el enlace parecia seguir la frase. */}
        {/[.!?)]$/.test(resumen) ? resumen : `${resumen}.`}
        {ancla !== null && (
          <>
            {' '}
            <Link className="cartela-glosario" to={`/glosario#${ancla}`} state={desde}>
              En el glosario
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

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
