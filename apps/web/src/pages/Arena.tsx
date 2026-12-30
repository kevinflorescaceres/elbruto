/**
 * Elegir rival (`/b/:slug/arena`): un modal que `Rutas` (main.tsx) abre sobre la pagina
 * desde la que se llego. En el movil, centrado y con su carrusel (o la lista, si
 * se apago en Opciones); en escritorio, ancho y con la rejilla.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  esGigante,
  GIGANTE_DESDE,
  NIVELES_ABAJO,
  NIVELES_ARRIBA,
  xpPorPelea,
} from '@camorra/engine';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ARENA_RIVALES, BUSCAR_MAX, EXCLUIR_MAX, type SoloRivales } from '@camorra/shared';
import { IconoLupa } from '../iconos.js';
import { Cinta } from '../Cinta.js';
import { SelloRacha } from '../SelloRacha.js';
import { armaVisible, CabezaRetrato, Fighter } from '../art/Fighter.js';
import { Boton, cuenta, record, TarjetaBoton, TusCifras } from '../ui.js';
import { useBrute, usePelear } from '../hooks.js';
import { textoPrecio } from '../portada.js';
import { EsperaCifras, EsperaRival } from '../Esqueleto.js';
import { EnlaceCerrando, Modal } from '../Modal.js';
import { useCarrusel, useMovil } from '../useCarrusel.js';
import { leerOpciones } from '../opciones.js';
import { YA_VENCIDO } from '../rivalDetalle.js';
import { idTarjetaRival, TarjetaRival } from '../TarjetaRival.js';
import { api, ApiError } from '../api.js';
import { RepartirPuntos } from '../RepartirPuntos.js';

interface Pestana {
  solo: SoloRivales | undefined;
  texto: string;
  /** Que es, en la ayuda de la cabecera. */
  ayuda: string;
  nadie: string;
  noHayMas: string;
}

const PESTANAS: readonly [Pestana, ...Pestana[]] = [
  {
    solo: undefined,
    texto: 'Rivales',
    ayuda:
      'De tu nivel, uno más o uno menos. Salen primero los peleones de otros jugadores y, si faltan, se completa con bots. Ganarle a uno de más nivel da más experiencia; a uno de menos, menos.',
    nadie: 'Nadie de tu nivel por aquí.',
    noHayMas: 'No hay nadie más de tu nivel.',
  },
  {
    solo: 'bots',
    texto: 'Bots',
    ayuda:
      'También de tu nivel, pero los pone el juego: no hay nadie detrás. Sirven para entrenar.',
    nadie: 'No hay bots de tu nivel.',
    noHayMas: 'No hay más bots de tu nivel.',
  },
  {
    solo: 'gigantes',
    texto: 'Gigantes',
    ayuda: `Te sacan ${GIGANTE_DESDE} o ${NIVELES_ARRIBA} niveles, así que vas en desventaja, pero ganarles da 5 de experiencia, lo máximo. Pueden ser de otros jugadores o bots.`,
    nadie: 'No hay gigantes para tu nivel.',
    noHayMas: 'No hay más gigantes para tu nivel.',
  },
];

/** Lo que se espera tras la ultima tecla antes de buscar. */
const ESPERA_TECLEO_MS = 300;

/** El «?» junto al titulo: en una bajada, cada pestana movia la pagina o quedaba suelta. */
function AyudaPeleas() {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        className="ayuda-abrir"
        aria-label="Qué es cada tipo de pelea"
        aria-haspopup="dialog"
        onClick={() => setAbierto(true)}
      />
      <Modal
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo="Tipos de pelea"
        className="modal-hoja que-hace"
      >
        <dl>
          {PESTANAS.map((p) => (
            <div key={p.texto}>
              <dt>{p.texto}</dt>
              <dd>{p.ayuda}</dd>
            </div>
          ))}
        </dl>
        <p>
          Todas gastan una pelea, menos la primera contra tu rival del día. Mientras más nivel tenga
          tu rival, más experiencia te da ganarle, y si pierdes igual te llevas algo.
        </p>
        <p>
          <EnlaceCerrando to="/como-se-juega#experiencia">Ver cuánta da cada uno</EnlaceCerrando>
        </p>
      </Modal>
    </>
  );
}

type Yo = ReturnType<typeof useBrute>;

/** `vez`: cada apertura del modal trae su tanda, sin ensenar antes la de la anterior. */
function useArena(slug: string, yo: Yo, vez: number) {
  // Tocar una tarjeta la elige; pelear es otro gesto (el boton del pie). En el movil no se
  // usa: alli el elegido es el que esta centrado en el carrusel.
  const [tocado, setTocado] = useState<string | null>(null);
  // Pelear con un bot o con un gigante cuenta igual.
  const [pestana, setPestana] = useState(PESTANAS[0]);
  // Lo escrito en el buscador y lo que ya se busca: se espera a que pare de teclear.
  const [texto, setTexto] = useState('');
  const [buscar, setBuscar] = useState('');
  useEffect(() => {
    if (texto.trim() === buscar) return;
    const id = window.setTimeout(() => {
      setBuscar(texto.trim());
      setTocado(null);
    }, ESPERA_TECLEO_MS);
    return () => window.clearTimeout(id);
  }, [texto, buscar]);
  // Cada pagina es una tanda al azar; la siguiente se pide excluyendo a los
  // ya vistos. Una tanda corta quiere decir que no queda nadie mas.
  const opponents = useInfiniteQuery({
    queryKey: ['opponents', slug, pestana.texto, buscar, vez],
    queryFn: ({ pageParam }) => api.opponents(slug, pestana.solo, pageParam, buscar),
    initialPageParam: [] as string[],
    getNextPageParam: (ultima, _paginas, vistos) => {
      if (ultima.opponents.length < ARENA_RIVALES) return undefined;
      const siguientes = [...vistos, ...ultima.opponents.map((r) => r.slug)];
      return siguientes.length > EXCLUIR_MAX ? undefined : siguientes;
    },
    // Cada visita a la arena debe traer una tanda nueva.
    staleTime: 0,
    gcTime: 0,
    // Al volver la red traeria otra gente, y el boton pasaria a otro rival sin avisar.
    refetchOnReconnect: false,
  });
  const rivales = opponents.data?.pages.flatMap((p) => p.opponents) ?? [];

  const fight = usePelear(slug);

  // Tras la ultima tanda, pedir otra o decir que no queda nadie.
  const hayFinal = opponents.hasNextPage || (opponents.data?.pages.length ?? 0) > 1;
  // Se lee al abrir la arena: la opcion se cambia en otra pantalla.
  const [{ carruselRivales }] = useState(leerOpciones);
  const carrusel = useCarrusel(rivales.length + (hayFinal ? 1 : 0), carruselRivales);
  const { centrar, enfocar } = carrusel;
  const elegido = carrusel.activo
    ? rivales[carrusel.indice]
    : rivales.find((r) => r.slug === tocado);

  // Otra tanda: quien estaba en la tarjeta de «Mostrar mas» se queda en el primero de los
  // nuevos (el navegador la seguiria hasta el final y se los saltaria). Los demas no se mueven:
  // la tanda llega sola, mientras miran a otro.
  const antes = useRef(0);
  const pedidaAMano = useRef(false);
  const { indice } = carrusel;
  useLayoutEffect(() => {
    if (antes.current > 0 && rivales.length > antes.current) {
      if (carrusel.activo && indice >= antes.current) centrar(antes.current, true);
      // El boton se apaga mientras carga y pierde el foco: sigue en el primero nuevo.
      if (pedidaAMano.current) enfocar(antes.current);
    }
    pedidaAMano.current = false;
    antes.current = rivales.length;
    // `indice` solo se lee al llegar la tanda: moverse no es una tanda nueva.
  }, [carrusel.activo, centrar, enfocar, rivales.length]);

  // La tanda siguiente se pide sola un poco antes del final. Si falla no insiste: queda el boton.
  const [final, setFinal] = useState<HTMLElement | null>(null);
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = opponents;
  const puedePedir = hasNextPage && !isFetching && !isFetchNextPageError;
  const cercaDelFinal = carrusel.activo && indice >= rivales.length - 2;
  useEffect(() => {
    if (!puedePedir) return;
    if (carrusel.activo) {
      if (cercaDelFinal) void fetchNextPage();
      return;
    }
    if (final === null) return;
    const vigia = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting === true) void fetchNextPage();
      },
      { root: final.closest('.modal-cuerpo'), rootMargin: '0px 0px 240px' },
    );
    vigia.observe(final);
    return () => vigia.disconnect();
  }, [carrusel.activo, cercaDelFinal, fetchNextPage, final, puedePedir]);

  const pedirMas = () => {
    pedidaAMano.current = true;
    void fetchNextPage();
  };

  const elegirPestana = (p: Pestana) => {
    setPestana(p);
    setTocado(null);
    setTexto('');
    setBuscar('');
  };
  const dejarDeBuscar = () => {
    setTexto('');
    setBuscar('');
    setTocado(null);
  };

  return {
    slug,
    yo,
    carruselRivales,
    opponents,
    rivales,
    fight,
    hayFinal,
    carrusel,
    elegido,
    tocar: setTocado,
    pestana,
    elegirPestana,
    texto,
    setTexto,
    buscar,
    dejarDeBuscar,
    pedirMas,
    setFinal,
  };
}

type Arena = ReturnType<typeof useArena>;

/** Por que no hay rivales, para el titulo y el texto; `null` si no ha fallado. */
function falloDe({ opponents }: Arena): { titulo: string; texto: string } | null {
  // Con gente ya a la vista, que falle otra tanda no se la quita: queda «Mostrar más».
  if (!opponents.error || opponents.data !== undefined) return null;
  // Solo un 403 quiere decir que no es tuyo; un 404, un limite o la red caida son otra cosa.
  const estado = opponents.error instanceof ApiError ? opponents.error.status : 0;
  if (estado === 403)
    return {
      titulo: 'Aquí no pintas nada',
      texto: 'Solo el dueño de un peleón puede buscarle pelea.',
    };
  if (estado === 404)
    return {
      titulo: 'Ese peleón no existe',
      texto: 'Puede que el enlace esté mal copiado o que lo hayan retirado.',
    };
  if (estado === 429)
    return {
      titulo: 'Demasiadas vueltas',
      texto: 'Has buscado rivales muchas veces seguidas. Espera un momento y vuelve a entrar.',
    };
  return {
    titulo: 'No se han podido traer los rivales',
    texto: 'Revisa la conexión y vuelve a probar.',
  };
}

function MisCifras({ yo }: { yo: Yo }) {
  if (yo.isPending) return <EsperaCifras />;
  if (yo.data === undefined) return null;
  return (
    <TusCifras
      brute={yo.data}
      cara={<CabezaRetrato appearance={yo.data.appearance} slug={yo.data.slug} size={36} />}
    />
  );
}

/** Con quien peleas, bajo el titulo: en el carrusel tus cifras van en cada tarjeta, sin tu nombre. */
function QuienPelea({ yo }: { yo: Yo }) {
  // Mientras llega, su hueco: el modal no salta.
  if (yo.data === undefined) return <span className="arena-quien" />;
  return (
    <span className="arena-quien">
      <CabezaRetrato appearance={yo.data.appearance} slug={yo.data.slug} size={28} />
      <span>
        Peleas con <strong>{yo.data.name}</strong> · Nivel {yo.data.level}
      </span>
    </span>
  );
}

/** `alCancelar`: en el movil, donde ocupa el sitio de las pestanas. */
function Buscador({ arena, alCancelar }: { arena: Arena; alCancelar?: () => void }) {
  return (
    <form
      role="search"
      className="buscar-rival"
      onSubmit={(e) => {
        e.preventDefault();
        // Ya se busca al teclear: Intro solo recoge el teclado del telefono.
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      }}
    >
      <input
        type="search"
        aria-label="Buscar rival por nombre"
        placeholder="Buscar por nombre"
        maxLength={BUSCAR_MAX}
        enterKeyHint="search"
        autoComplete="off"
        // Solo al abrirlo con la lupa: en escritorio esta siempre y no roba el foco del titulo.
        autoFocus={alCancelar !== undefined}
        value={arena.texto}
        onChange={(e) => arena.setTexto(e.target.value)}
      />
      {alCancelar !== undefined && (
        <button type="button" className="boton-texto" onClick={alCancelar}>
          Cancelar
        </button>
      )}
    </form>
  );
}

function Filtro({ arena }: { arena: Arena }) {
  const { pestana, elegirPestana, carrusel, rivales, elegido, buscar } = arena;
  return (
    <div className="solapas" role="group" aria-label="Contra quién pelear">
      {PESTANAS.map((p) => (
        <button
          key={p.texto}
          type="button"
          // Al buscar por nombre se mira en todas.
          aria-pressed={pestana === p && buscar === ''}
          onClick={() => elegirPestana(p)}
        >
          {p.texto}
        </button>
      ))}
      {carrusel.activo && rivales.length > 1 && elegido !== undefined && (
        <span className="apagado rivales-cuenta">
          {carrusel.indice + 1} de {rivales.length}
        </span>
      )}
    </div>
  );
}

/** Dice entre que niveles se busco: el que falta puede existir y no estar a su alcance. */
const nadieSeLlama = (nivel: number | undefined): string =>
  nivel === undefined
    ? 'No hay nadie con ese nombre.'
    : `Nadie con ese nombre entre los niveles ${Math.max(1, nivel - NIVELES_ABAJO)} y ${nivel + NIVELES_ARRIBA}, que son los que puedes pelear.`;

function Rivales({ arena }: { arena: Arena }) {
  const {
    yo,
    carruselRivales,
    opponents,
    rivales,
    fight,
    hayFinal,
    carrusel,
    elegido,
    tocar,
    pestana,
    buscar,
    pedirMas,
    setFinal,
  } = arena;
  const { centrar, enfocar } = carrusel;

  // En el carrusel solo entra en el Tab lo que esta centrado, y las flechas pasan de uno a
  // otro: con todas en el Tab, llegar al boton de pelear cambiaba de rival por el camino.
  const enTab = (i: number) => (carrusel.activo && carrusel.indice !== i ? -1 : undefined);

  return (
    <>
      {opponents.isPending && (
        <p className="solo-lector" role="status">
          Buscando rivales…
        </p>
      )}
      {opponents.data !== undefined && rivales.length === 0 && (
        <p className="apagado" role="status">
          {buscar === '' ? pestana.nadie : nadieSeLlama(yo.data?.level)}
        </p>
      )}
      <div
        // Otra pestana, otra caja: las tarjetas de espera guardarian el scroll de la anterior.
        key={`${pestana.texto}|${buscar}`}
        ref={carrusel.ref}
        aria-busy={opponents.isPending}
        // Sin `rivales`, ninguna regla del carrusel aplica: la lista de siempre, tambien en el movil.
        className={carruselRivales ? 'rejilla rivales' : 'rejilla'}
        role="group"
        aria-label={buscar === '' ? pestana.texto : 'Resultados'}
        onKeyDown={(e) => {
          const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!carrusel.activo || paso === 0) return;
          e.preventDefault();
          // Desde la enfocada: `indice` va por detras mientras el carrusel aun se mueve.
          const desde = [...e.currentTarget.children].findIndex((h) =>
            h.contains(e.target as Node),
          );
          enfocar(desde + paso);
        }}
        // Con el teclado, la tarjeta enfocada pasa al centro y queda elegida.
        onFocus={(e) => {
          if (!carrusel.activo || !e.target.matches(':focus-visible')) return;
          centrar([...e.currentTarget.children].findIndex((h) => h.contains(e.target)));
        }}
      >
        {opponents.isPending &&
          Array.from({ length: ARENA_RIVALES }, (_, i) => (
            <EsperaRival key={i} grande={carrusel.activo} />
          ))}
        {rivales.map((rival, i) =>
          carrusel.activo ? (
            <TarjetaRival
              key={rival.slug}
              rival={rival}
              yo={yo.data}
              enTab={enTab(i)}
              boton={
                <TarjetaBoton
                  tabIndex={enTab(i)}
                  disabled={fight.isPending}
                  seleccionada={elegido?.slug === rival.slug}
                  etiquetadaPor={idTarjetaRival(rival.slug)}
                  onClick={() => centrar(i)}
                />
              }
            />
          ) : (
            <TarjetaBoton
              key={rival.slug}
              tabIndex={enTab(i)}
              disabled={fight.isPending}
              seleccionada={elegido?.slug === rival.slug}
              onClick={() => tocar(rival.slug)}
            >
              <div className="ficha-mini">
                <Fighter
                  appearance={rival.appearance}
                  slug={rival.slug}
                  weapon={armaVisible(rival.weapons)}
                  height={92}
                />
                <div className="rival-datos">
                  <strong className="rival-nombre">{rival.name}</strong>
                  <span className="apagado">
                    Nivel {rival.level} · {rival.maxHp} de vida
                  </span>
                  <span className="apagado">{record(rival.wins, rival.losses)}</span>
                  {yo.data !== undefined && (
                    <span className="apagado">
                      Si le ganas, +{xpPorPelea(yo.data.level, rival.level, true)} de experiencia
                    </span>
                  )}
                  {rival.precio !== null && (
                    <span className="rival-precio">{textoPrecio(rival.precio)}</span>
                  )}
                  <span className="apagado">
                    {cuenta(rival.weapons.length, 'arma', 'armas')} ·{' '}
                    {cuenta(rival.skills.length, 'maña', 'mañas')} ·{' '}
                    {cuenta(rival.pets.length, 'bicho', 'bichos')}
                  </span>
                  {rival.vencidoHoy && <span className="ya-vencido">{YA_VENCIDO}</span>}
                </div>
                {/* En la esquina: bajo el nombre hacian mas alta la tarjeta de quien los lleva. */}
                <div className="rival-sellos">
                  <SelloRacha racha={rival.racha} />
                  <Cinta cinta={rival.cinta} />
                  {yo.data !== undefined && esGigante(yo.data.level, rival.level) && (
                    <span className="marca-gigante">+{rival.level - yo.data.level} niveles</span>
                  )}
                </div>
              </div>
            </TarjetaBoton>
          ),
        )}
        {hayFinal && (
          <div className="mas-rivales" ref={setFinal}>
            {opponents.hasNextPage ? (
              <Boton
                tabIndex={enTab(rivales.length)}
                disabled={opponents.isFetchingNextPage}
                onClick={pedirMas}
              >
                {opponents.isFetchingNextPage ? 'Buscando…' : 'Mostrar más'}
              </Boton>
            ) : (
              <p className="apagado">
                {buscar === '' ? pestana.noHayMas : 'No hay nadie más con ese nombre.'}
              </p>
            )}
          </div>
        )}
      </div>
      {carrusel.activo && (
        <p className="solo-lector" role="status">
          {elegido !== undefined && `${elegido.name}, ${carrusel.indice + 1} de ${rivales.length}`}
        </p>
      )}
    </>
  );
}

function ErrorAlPelear({ fight }: { fight: Arena['fight'] }) {
  if (!fight.error) return null;
  return (
    <p className="error" role="alert">
      {fight.error instanceof ApiError ? fight.error.message : 'No se ha podido pelear'}
    </p>
  );
}

/** Lo que dice el boton de pelear. */
function textoDePelear({ fight, opponents, elegido }: Arena): string {
  if (fight.isPending) return 'Peleando…';
  if (opponents.isPending) return 'Buscando…';
  return elegido === undefined ? 'Elige rival' : `Pelear contra ${elegido.name}`;
}

/**
 * El modal de elegir rival. En escritorio tus cifras van en el pie, junto al boton, para
 * comparar sin perderlas al bajar por la lista. En el movil el carrusel ya las pone en cada
 * tarjeta, y la cabecera dice con quien peleas; con la lista van arriba. `vez` cuenta las
 * aperturas: cada una monta su modal (la `key`, en main.tsx), que sigue montado al cerrar
 * para irse animado.
 */
export function ArenaEncima({
  slug,
  vez,
  abierto: pedido,
  alCerrar,
}: {
  slug: string;
  vez: number;
  abierto: boolean;
  alCerrar: () => void;
}) {
  // Aqui y no en quien lo monta: la consulta solo repinta al componente que lee sus datos, y
  // el carrusel se quedaba sin tus cifras si llegaban antes que los rivales.
  // Sin refrescarlo: la ficha de debajo cambia su boton por «Comprobando…» mientras tanto, y
  // al cerrar el foco no tenia adonde volver.
  const yo = useBrute(slug, true, Infinity);
  const arena = useArena(slug, yo, vez);
  const { fight, carrusel, elegido } = arena;
  const movil = useMovil();
  const [buscando, setBuscando] = useState(false);
  const lupa = useRef<HTMLButtonElement>(null);
  const enBusqueda = movil && buscando;
  const cerrarBuscador = () => {
    arena.dejarDeBuscar();
    setBuscando(false);
    lupa.current?.focus();
  };
  // Sin peleon no se abre: con el enlace directo, ya lo dice la ficha de debajo.
  const abierto = pedido && !yo.isError;
  const fallo = falloDe(arena);

  if (fallo !== null) {
    return (
      <Modal abierto={abierto} alCerrar={alCerrar} titulo={fallo.titulo}>
        <p className="apagado">{fallo.texto}</p>
      </Modal>
    );
  }

  return (
    <Modal
      abierto={abierto}
      alCerrar={alCerrar}
      titulo="Elige rival"
      junto={
        <>
          <AyudaPeleas />
          {movil && (
            <button
              ref={lupa}
              type="button"
              className="lupa-abrir"
              aria-label="Buscar por nombre"
              aria-expanded={buscando}
              onClick={() => (buscando ? cerrarBuscador() : setBuscando(true))}
            >
              <IconoLupa />
            </button>
          )}
        </>
      }
      bajada={carrusel.activo ? <QuienPelea yo={yo} /> : undefined}
      className="arena-modal"
      pie={
        <>
          <ErrorAlPelear fight={fight} />
          {!movil && <MisCifras yo={yo} />}
          {/* Apagado tambien mientras se desliza: el nombre es el de quien estaba, no el de
              quien esta pasando. */}
          <Boton
            tipo="principal"
            disabled={fight.isPending || carrusel.moviendo || elegido === undefined}
            onClick={() => {
              if (elegido !== undefined) fight.mutate(elegido.slug);
            }}
          >
            {textoDePelear(arena)}
          </Boton>
        </>
      }
    >
      {yo.data !== undefined && yo.data.puntosPorRepartir > 0 && <RepartirPuntos brute={yo.data} />}
      {enBusqueda ? (
        <Buscador arena={arena} alCancelar={cerrarBuscador} />
      ) : (
        <div className="arena-filtros">
          <Filtro arena={arena} />
          {!movil && <Buscador arena={arena} />}
        </div>
      )}
      {movil && !carrusel.activo && <MisCifras yo={yo} />}
      <Rivales arena={arena} />
    </Modal>
  );
}
