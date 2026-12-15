import { AvisarPeleas } from '../AvisarPeleas.js';
import { lazy, Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import {
  aguanteEnCombate,
  getPet,
  getSkill,
  getWeapon,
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
import { Cuenta } from '../Cuenta.js';
import type { BruteProfile } from '@camorra/shared';
import {
  QueHaceCadaCifra,
  Medidor,
  Boton,
  BuscarPelea,
  ESTADISTICAS,
  cifraEnCombate,
  EnlaceVolver,
  Letrero,
  Pagina,
  record,
  Tarjeta,
  useVolverAPortada,
} from '../ui.js';
import { cuando, RachaCortada, Resultado } from '../historial.js';
import { RachasFicha } from '../RachasFicha.js';
import { api, ApiError } from '../api.js';
import { useBrute, useIsMine, useMe } from '../hooks.js';
import { ReclutasDe } from '../Reclutas.js';
import { CompartirEnlace } from '../CompartirEnlace.js';
import { NadieAqui } from '../Escenario.js';
import { CrearAqui } from '../CrearPeleon.js';
import { Modal } from '../Modal.js';
import { EstrenarRopa } from '../EstrenarRopa.js';
import { describePet, describeSkill, describeWeapon } from '../skillText.js';
import { anclaGlosario, type DesdeFicha } from '../glosario.js';
import { Esqueleto } from '../Esqueleto.js';

// El escenario lleva Pixi: se baja aparte, y hasta entonces se ve el retrato quieto.
const EscenaFichaLienzo = lazy(() =>
  import('../EscenaFicha.js').then((m) => ({ default: m.EscenaFichaLienzo })),
);

/** Px por unidad de dibujo de las piezas del armero y de los bichos de la perrera. */
const ESCALA_ARMERO = 1.7;
const ESCALA_PERRERA = 0.9;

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
  const [creando, setCreando] = useState(false);

  // Solo valen los mios que puedan atacarle: el mio primero, el rival despues.
  const candidatos = (me.data?.brutes ?? [])
    .filter((b) => puedeAtacar(b.level, rival.level))
    .sort((a, b) => b.level - a.level);

  const desafiar = useMutation({
    mutationFn: (mio: string) => api.startFight(mio, rival.slug),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      await queryClient.invalidateQueries({ queryKey: ['hoy'] });
      await queryClient.invalidateQueries({ queryKey: ['brute', rival.slug] });
      await navigate(`/fight/${res.fightId}`);
    },
  });

  if (me.data === undefined) return null;
  // Sin peleon: una tarjeta del alto de la de pelear, y el formulario en el modal.
  // Entero aqui medio la columna del peleon y la soltaba en casi cualquier pantalla.
  if (me.data.brutes.length === 0) {
    return (
      <Tarjeta className="ficha-y-tu">
        <h3>¿Y tú?</h3>
        <p>Para desafiar a {rival.name} necesitas un peleón. Pon un nombre y lo tienes.</p>
        <Boton tipo="principal" onClick={() => setCreando(true)}>
          Crear el mío
        </Boton>
        <Modal
          abierto={creando}
          alCerrar={() => setCreando(false)}
          titulo="Tu peleón"
          bajada={`Con él ya puedes desafiar a ${rival.name}.`}
          foco="campo"
        >
          <CrearAqui titulo={null} aviso={null} />
        </Modal>
      </Tarjeta>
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

/** El unico corte de la hoja (DESIGN.md): a partir de el, escenario y datos van en dos columnas. */
const DOS_COLUMNAS = '(min-width: 48rem)';

function useEsAncho(): boolean {
  return useSyncExternalStore(
    (avisar) => {
      const consulta = window.matchMedia(DOS_COLUMNAS);
      consulta.addEventListener('change', avisar);
      return () => consulta.removeEventListener('change', avisar);
    },
    () => window.matchMedia(DOS_COLUMNAS).matches,
  );
}

type Seleccion =
  | { tipo: 'arma'; id: string; tiene: boolean }
  | { tipo: 'mana'; id: string; tiene: boolean }
  | { tipo: 'bicho'; id: string; tiene: boolean; indice: number };

export function BrutePage() {
  const { slug = '' } = useParams();
  const brute = useBrute(slug);
  const { mio: mine, sabido: saberDeQuienEs } = useIsMine(slug);
  const history = useInfiniteQuery({
    queryKey: ['fights', slug],
    queryFn: ({ pageParam }) => api.fights(slug, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (ultima) => ultima.nextCursor ?? undefined,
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
    document.querySelectorAll<HTMLAnchorElement>('.historial li > a')[enfocarPelea]?.focus();
    setEnfocarPelea(null);
  }, [enfocarPelea, peleas.length]);
  const volver = useVolverAPortada();
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null);
  const [gesto, setGesto] = useState<{ g: Gesto; vez: number } | null>(null);
  const ancho = useEsAncho();

  // Soltar lo elegido: con Escape, o tocando fuera de la coleccion y del escenario.
  // En el movil el escenario va pegado arriba y tambien es «fuera»: es donde se toca
  // para cerrar la hoja. La coleccion no: apoyar el dedo para bajar la cerraria.
  // El bicho de pie vuelve a echarse.
  useEffect(() => {
    if (seleccion === null) return;
    const soltar = () => setSeleccion(null);
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Desde la equis o el enlace de la cartela, el foco volveria a <body> al cerrarse.
      if (document.activeElement?.closest('.cartela') != null)
        document.querySelector<HTMLElement>('.ficha-coleccion [aria-pressed="true"]')?.focus();
      soltar();
    };
    const dentro = ancho ? '.ficha-coleccion, .escena-pegada' : '.ficha-coleccion, .cartela';
    const fuera = (e: PointerEvent) => {
      if (!(e.target instanceof Element)) return;
      if (e.target.closest(dentro) === null) soltar();
    };
    document.addEventListener('keydown', tecla);
    document.addEventListener('pointerdown', fuera);
    return () => {
      document.removeEventListener('keydown', tecla);
      document.removeEventListener('pointerdown', fuera);
    };
  }, [seleccion, ancho]);

  if (brute.isPending)
    return (
      <Pagina ancha esperando="compacta">
        <Esqueleto forma="ficha" />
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
  const enMano = armaVisible(b.weapons)?.id ?? 'punos';

  const tocar = (s: Seleccion) => {
    setSeleccion(s);
    if (!s.tiene || s.tipo === 'bicho') return;
    const g: Gesto = { tipo: s.tipo, id: s.id };
    setGesto((antes) => ({ g, vez: (antes?.vez ?? 0) + 1 }));
  };
  // El bicho elegido (si es suyo) se pone de pie mientras siga elegido.
  const bichoEnPie = seleccion?.tipo === 'bicho' && seleccion.tiene ? seleccion.indice : null;
  // Cerrar con la equis devuelve el foco a la pieza elegida: el boton desaparece
  // con la cartela y el foco caeria en <body>.
  const cerrarCartela = () => {
    document.querySelector<HTMLElement>('.ficha-coleccion [aria-pressed="true"]')?.focus();
    setSeleccion(null);
  };
  const elegido = (tipo: Seleccion['tipo'], id: string) =>
    seleccion !== null && seleccion.tipo === tipo && seleccion.id === id;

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

  // Desafiar o pelear: en escritorio, bajo el escenario que acompana; en el movil,
  // tras la coleccion, y la tarjeta de pelear pegada al pie.
  const acciones = (
    <>
      {saberDeQuienEs && !mine && (
        <div className="ficha-desafio">
          <Desafio rival={b} />
        </div>
      )}

      {mine && (
        // En el movil va pegada al pie: lo que se viene a hacer cada dia quedaba
        // debajo del pliegue, tras el escenario.
        // Sin peleas ni mejora no hay nada que hacer: no se pega al pie, que en un
        // movil chico robaba media pantalla para un boton apagado.
        <Tarjeta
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
    </>
  );

  // Solo los tuyos cuelgan de «Mis peleones»: la de un rival vuelve a la portada.
  const ruta = mine ? [volver, { a: '/mis-peleones', texto: 'Mis peleones' }] : undefined;

  const bajada = (
    <>
      {/* La experiencia ya va en su barra: aqui sobraba repetida. */}
      Nivel {b.level} · {record(b.wins, b.losses)}
      {b.isBot && ` · ${segun(b.appearance.gender, 'peleón', 'peleona')} de la casa`}
    </>
  );

  // El escenario con su cartela (y, en escritorio, el nombre encima y la accion
  // debajo). El nombre va en la columna, no en la cabecera de la pagina: con la
  // barra fija, la columna arranca bajo ella y al bajar solo se mueve la derecha.
  // `{ancho && ...}` deja su hueco aunque no pinte: el marco sigue en su sitio y
  // React no vuelve a montar el lienzo al cruzar el corte.
  const escena = (
    <div className="escena-pegada">
      {ancho && (
        <div className="cabecera compacta ficha-cabecera">
          <EnlaceVolver volver={volver} ruta={ruta} />
          <h1>{b.name}</h1>
          <p className="cabecera-bajada">{bajada}</p>
        </div>
      )}
      {/* La cartela va fuera del escenario: lo de dentro de un role=img no lo lee nadie. */}
      <div className="escena-marco">
        <div
          className="escena"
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
              gesto={gesto}
              bichoEnPie={bichoEnPie}
              retrato={retrato}
            />
          </Suspense>
        </div>
      </div>
      <Cartela seleccion={seleccion} b={b} desde={desde} mio={mine} alCerrar={cerrarCartela} />
      {ancho && acciones}
    </div>
  );

  const coleccion = (
    <>
      {mine && b.pendingOutfit && <EstrenarRopa brute={b} />}

      <Medidor
        tipo="xp"
        nombre="Experiencia"
        valor={b.xp}
        maximo={b.xpToNextLevel}
        detalle={`de ${b.xpToNextLevel} para el nivel ${b.level + 1}`}
      />

      <section className="ficha-bloque" aria-labelledby="cifras-titulo">
        <h2 className="cifras-titulo" id="cifras-titulo">
          Cifras
        </h2>
        <TizaCifras b={b} />
        <QueHaceCadaCifra />
      </section>

      <Letrero>Lo que tiene</Letrero>
      <p className="apagado">Toca un arma, una maña o un bicho y {b.name} te lo enseña.</p>

      <Coleccion titulo="Armas" tiene={b.weapons.length} de={WEAPONS.length}>
        <ul className="armero">
          <li>
            <button
              type="button"
              className="pieza-armero tiene"
              aria-pressed={elegido('arma', 'punos')}
              aria-describedby="pista-arma-punos"
              onClick={() => tocar({ tipo: 'arma', id: 'punos', tiene: true })}
            >
              <span className="pieza-dibujo">
                <Arma id="punos" escala={ESCALA_ARMERO} />
              </span>
              <span className="pieza-nombre">Puños</span>
            </button>
            <Pista id="pista-arma-punos" texto={describeWeapon(getWeapon('punos'))} />
          </li>
          {WEAPONS.map((w) => {
            const tiene = b.weapons.includes(w.id);
            return (
              <li key={w.id}>
                <button
                  type="button"
                  className={tiene ? 'pieza-armero tiene' : 'pieza-armero falta'}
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
                  </span>
                </button>
                <Pista id={`pista-arma-${w.id}`} texto={describeWeapon(w)} />
              </li>
            );
          })}
        </ul>
      </Coleccion>

      <Coleccion titulo="Mañas" tiene={b.skills.length} de={SKILLS.length}>
        <ul className="baraja">
          {SKILLS.map((sk) => {
            const tiene = b.skills.includes(sk.id);
            return (
              <li key={sk.id}>
                <button
                  type="button"
                  className={tiene ? 'naipe tiene' : 'naipe falta'}
                  aria-pressed={elegido('mana', sk.id)}
                  aria-describedby={`pista-mana-${sk.id}`}
                  onClick={() => tocar({ tipo: 'mana', id: sk.id, tiene })}
                >
                  <span className="naipe-palo">{sk.type === 'pasiva' ? 'Pasiva' : 'Activa'}</span>
                  <span className="naipe-nombre">{sk.name}</span>
                  {!tiene && <span className="solo-lector"> (no la tiene)</span>}
                </button>
                <Pista id={`pista-mana-${sk.id}`} texto={describeSkill(sk)} />
              </li>
            );
          })}
        </ul>
      </Coleccion>

      <Coleccion titulo="Bichos" tiene={new Set(b.pets).size} de={PETS.length}>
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
      </Coleccion>

      <p className="equipo-glosario">
        <Link to="/glosario" state={desde}>
          Todas las armas, mañas y bichos, con sus cifras
        </Link>
      </p>
    </>
  );

  const recluta = (
    <>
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
          {b.pupils > 0 && <ReclutasDe slug={b.slug} />}
        </Tarjeta>
      )}
    </>
  );

  // Rachas y peleas.
  const historial = (
    <>
      <RachasFicha b={b} mio={mine} />

      <Letrero>Peleas</Letrero>
      {history.data !== undefined && peleas.length === 0 && (
        <p className="apagado">Todavía no ha peleado.</p>
      )}
      {peleas.length > 0 && (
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
      )}
      {history.hasNextPage && (
        <Boton onClick={() => void verMasPeleas()} disabled={history.isFetchingNextPage}>
          {history.isFetchingNextPage ? 'Cargando…' : 'Ver más peleas'}
        </Boton>
      )}
    </>
  );

  // Denunciar el nombre de tu propio peleon no tiene sentido.
  const denuncia = !mine && (
    <div className="denuncia">
      <Denuncia slug={slug} gender={b.appearance.gender} />
    </div>
  );

  return (
    <Pagina
      ancha
      volver={ancho ? undefined : volver}
      ruta={ancho ? undefined : ruta}
      cabecera={ancho ? undefined : { compacta: true, titulo: b.name, bajada }}
      tituloPestana={b.name}
    >
      {/* Los dos montajes empiezan igual (div > div > escenario): al cruzar el corte,
          React conserva el escenario y no vuelve a montar el lienzo. */}
      {ancho ? (
        <div className="ficha-dos">
          {/* La columna del peleon, quieta toda la ficha: el escenario arriba y, debajo,
              rachas y peleas con su propio desplazamiento. */}
          <div className="ficha-izq">
            {escena}
            <div
              className="ficha-col-datos ficha-desliza"
              role="region"
              aria-label="Rachas y peleas"
              // Una zona con desplazamiento propio tiene que poder moverse con el teclado.
              tabIndex={0}
            >
              {historial}
            </div>
          </div>
          <div className="ficha-col-datos ficha-coleccion">
            {coleccion}
            {recluta}
            {denuncia}
          </div>
        </div>
      ) : (
        <div className="ficha-dos">
          {/* En el movil, el escenario va pegado bajo la barra sobre la coleccion; lo
              elegido sale en una hoja abajo (la cartela, fija al pie). */}
          <div className="ficha-tramo">
            {escena}
            <div className="ficha-col-datos ficha-coleccion">{coleccion}</div>
          </div>
          {acciones}
          <div className="ficha-col-datos ficha-resto">
            {historial}
            {recluta}
            {denuncia}
          </div>
        </div>
      )}
    </Pagina>
  );
}

/**
 * Las cifras en la pizarra (DESIGN.md, Cifras; estilo tiza): la vida, grande y en oro,
 * y las cuatro del combate. La vida es la maxima: una barra siempre llena no media nada.
 */
function TizaCifras({ b }: { b: BruteProfile }) {
  return (
    <dl className="tiza-cifras">
      <div className="tiza-vida">
        <dt>Vida</dt>
        <dd>{b.maxHp}</dd>
      </div>
      {ESTADISTICAS.map(([etiqueta, campo]) => (
        <div key={campo}>
          <dt>{etiqueta}</dt>
          <dd>{cifraEnCombate(b, campo)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Un apartado de la coleccion: su titulo con lo que lleva de lo que hay. */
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

function Coleccion({
  titulo,
  tiene,
  de,
  children,
}: {
  titulo: string;
  tiene: number;
  de: number;
  children: ReactNode;
}) {
  return (
    <section className="coleccion" aria-label={titulo}>
      {/* h3: los tres cuelgan del letrero «Lo que tiene». */}
      <h3 className="coleccion-titulo">
        {titulo}{' '}
        <span className="coleccion-cuenta">
          {tiene} de {de}
        </span>
      </h3>
      {children}
    </section>
  );
}

/**
 * Lo elegido, flotando sobre el pie del escenario: su nombre, que hace y, si no lo
 * tiene, que aun le falta. Sin nada elegido no ocupa sitio. La region viva esta
 * siempre montada (vacia o no): si apareciera con el texto, el primer cambio no se
 * anunciaria.
 */
function Cartela({
  seleccion,
  b,
  desde,
  mio,
  alCerrar,
}: {
  seleccion: Seleccion | null;
  b: BruteProfile;
  desde: DesdeFicha;
  mio: boolean;
  alCerrar: () => void;
}) {
  const clase =
    seleccion === null ? 'cartela' : `cartela abierta${seleccion.tiene ? '' : ' cartela-falta'}`;
  return (
    <div className={clase}>
      <div className="cartela-voz" aria-live="polite">
        {seleccion !== null && <CartelaTexto seleccion={seleccion} desde={desde} mio={mio} />}
      </div>
      {seleccion !== null && (
        <button
          type="button"
          className="modal-icono cartela-cerrar"
          aria-label={`Cerrar lo de ${b.name}`}
          onClick={alCerrar}
        >
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      )}
    </div>
  );
}

function CartelaTexto({
  seleccion,
  desde,
  mio,
}: {
  seleccion: Seleccion;
  desde: DesdeFicha;
  mio: boolean;
}) {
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

  const femenina = seleccion.tipo !== 'bicho';
  const falta = mio
    ? `Aún no ${femenina ? 'la' : 'lo'} tienes.`
    : `Aún no ${femenina ? 'la' : 'lo'} tiene.`;

  return (
    <>
      <p className="cartela-nombre">{nombre}</p>
      <p className="cartela-resumen">
        {!seleccion.tiene && <strong>{falta} </strong>}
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
    </>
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
