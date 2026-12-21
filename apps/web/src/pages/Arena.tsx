/**
 * Elegir rival. La misma direccion (`/b/:slug/arena`) se ve de dos formas, y lo decide
 * `Rutas` (main.tsx): en el movil, una pagina con su carrusel (o la lista, si se apago en
 * Opciones); en escritorio, un modal ancho sobre la pagina desde la que se abrio. Las
 * piezas son las mismas; cambia quien las envuelve.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { esGigante, GIGANTE_DESDE, NIVELES_ARRIBA } from '@camorra/engine';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ARENA_RIVALES, EXCLUIR_MAX, type SoloRivales } from '@camorra/shared';
import { SelloRacha } from '../SelloRacha.js';
import { Link, useParams } from 'react-router';
import { armaVisible, CabezaRetrato, Fighter } from '../art/Fighter.js';
import { Boton, Confirmar, cuenta, Pagina, record, TarjetaBoton, TusCifras } from '../ui.js';
import { useBrute, usePelear } from '../hooks.js';
import { EsperaCifras, EsperaRival } from '../Esqueleto.js';
import { Modal } from '../Modal.js';
import { useCarrusel } from '../useCarrusel.js';
import { leerOpciones } from '../opciones.js';
import { idTarjetaRival, TarjetaRival } from '../TarjetaRival.js';
import { api, ApiError } from '../api.js';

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
      'De tu nivel, uno más o uno menos. Salen primero los peleones de otros jugadores y, si faltan, se completa con bots.',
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
    ayuda: `Te sacan ${GIGANTE_DESDE} o ${NIVELES_ARRIBA} niveles, así que vas en desventaja. Pueden ser de otros jugadores o bots.`,
    nadie: 'No hay gigantes para tu nivel.',
    noHayMas: 'No hay más gigantes para tu nivel.',
  },
];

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
          Todas gastan una pelea del día, menos la primera contra tu rival del día, y dan la misma
          experiencia: 2 puntos si ganas y 1 si pierdes (2 si pierdes esa primera).
        </p>
      </Modal>
    </>
  );
}

type Yo = ReturnType<typeof useBrute>;

/** `vez`: cada apertura del modal trae su tanda, sin ensenar antes la de la anterior. */
function useArena(slug: string, yo: Yo, vez: number) {
  // Tocar una tarjeta la elige; pelear es otro gesto (Confirmar). En el movil no se
  // usa: alli el elegido es el que esta centrado en el carrusel.
  const [tocado, setTocado] = useState<string | null>(null);
  // Pelear con un bot o con un gigante cuenta igual.
  const [pestana, setPestana] = useState(PESTANAS[0]);
  // Cada pagina es una tanda al azar; "Mostrar mas" pide otra excluyendo a los
  // ya vistos. Una tanda corta quiere decir que no queda nadie mas.
  const opponents = useInfiniteQuery({
    queryKey: ['opponents', slug, pestana.texto, vez],
    queryFn: ({ pageParam }) => api.opponents(slug, pestana.solo, pageParam),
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

  // Otra tanda: se queda en el primero de los nuevos. Sin esto el navegador sigue a la
  // tarjeta de «Mostrar mas», que se ha ido al final, y se los salta.
  const antes = useRef(0);
  useLayoutEffect(() => {
    if (antes.current > 0 && rivales.length > antes.current) {
      if (carrusel.activo) centrar(antes.current, true);
      // «Mostrar mas» se apaga mientras carga y pierde el foco: sigue en el primero nuevo.
      if (document.activeElement === document.body) enfocar(antes.current);
    }
    antes.current = rivales.length;
  }, [carrusel.activo, centrar, enfocar, rivales.length]);

  const elegirPestana = (p: Pestana) => {
    setPestana(p);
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
  };
}

type Arena = ReturnType<typeof useArena>;

/** Por que no hay rivales, para el titulo y el texto; `null` si no ha fallado. */
function falloDe({ opponents }: Arena): { titulo: string; texto: string } | null {
  if (!opponents.error) return null;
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

function Filtro({ arena }: { arena: Arena }) {
  const { pestana, elegirPestana, carrusel, rivales, elegido } = arena;
  return (
    <div className="pestanas" role="group" aria-label="Contra quién pelear">
      {PESTANAS.map((p) => (
        <button
          key={p.texto}
          type="button"
          className="boton"
          aria-pressed={pestana === p}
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
        <p className="apagado">{pestana.nadie}</p>
      )}
      <div
        // Otra pestana, otra caja: las tarjetas de espera guardarian el scroll de la anterior.
        key={pestana.texto}
        ref={carrusel.ref}
        aria-busy={opponents.isPending}
        // Sin `rivales`, ninguna regla del carrusel aplica: la lista de siempre, tambien en el movil.
        className={carruselRivales ? 'rejilla rivales' : 'rejilla'}
        role="group"
        aria-label={pestana.texto}
        onKeyDown={(e) => {
          const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!carrusel.activo || paso === 0) return;
          e.preventDefault();
          enfocar(carrusel.indice + paso);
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
                  <span className="apagado">
                    {cuenta(rival.weapons.length, 'arma', 'armas')} ·{' '}
                    {cuenta(rival.skills.length, 'maña', 'mañas')} ·{' '}
                    {cuenta(rival.pets.length, 'bicho', 'bichos')}
                  </span>
                </div>
                {/* En la esquina: bajo el nombre hacian mas alta la tarjeta de quien los lleva. */}
                <div className="rival-sellos">
                  <SelloRacha racha={rival.racha} />
                  {yo.data !== undefined && esGigante(yo.data.level, rival.level) && (
                    <span className="marca-gigante">+{rival.level - yo.data.level} niveles</span>
                  )}
                </div>
              </div>
            </TarjetaBoton>
          ),
        )}
        {hayFinal && (
          <div className="mas-rivales">
            {opponents.hasNextPage ? (
              <Boton
                tabIndex={enTab(rivales.length)}
                disabled={opponents.isFetchingNextPage}
                onClick={() => void opponents.fetchNextPage()}
              >
                {opponents.isFetchingNextPage ? 'Buscando…' : 'Mostrar más'}
              </Boton>
            ) : (
              <p className="apagado">{pestana.noHayMas}</p>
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
 * En el movil: la pagina entera, con el carrusel y la barra de pelear al pie. En
 * escritorio esta ruta no se pinta: `Rutas` deja debajo la pagina de antes.
 */
export function ArenaPage() {
  const { slug = '' } = useParams();
  const yo = useBrute(slug);
  const arena = useArena(slug, yo, 0);
  const { opponents, rivales, fight, carrusel, elegido } = arena;
  const fallo = falloDe(arena);

  if (fallo !== null) {
    return (
      <Pagina>
        <h1>{fallo.titulo}</h1>
        <p className="apagado">{fallo.texto}</p>
        <Link to={`/b/${slug}`}>Volver a la ficha</Link>
      </Pagina>
    );
  }

  return (
    <Pagina
      volver={{ a: `/b/${slug}`, texto: 'Volver a la ficha' }}
      cabecera={{ titulo: 'Elige rival', junto: <AyudaPeleas /> }}
    >
      <Filtro arena={arena} />
      {/* En el carrusel no: cada tarjeta ya pone tus cifras junto a las del rival. */}
      {!carrusel.activo && <MisCifras yo={yo} />}
      <Rivales arena={arena} />
      {/* Junto al boton que lo provoca: arriba quedaba fuera de la vista. */}
      <ErrorAlPelear fight={fight} />
      {/* Con el carrusel siempre a la vista, y apagada mientras se desliza: el nombre del
          boton es el de quien estaba, no el de quien esta pasando. Con la lista, al tocar. */}
      {(elegido !== undefined ||
        (carrusel.activo && (opponents.isPending || rivales.length > 0))) && (
        <Confirmar
          disabled={fight.isPending || carrusel.moviendo || elegido === undefined}
          onClick={() => {
            if (elegido !== undefined) fight.mutate(elegido.slug);
          }}
        >
          {textoDePelear(arena)}
        </Confirmar>
      )}
    </Pagina>
  );
}

/**
 * En escritorio, encima de la pagina desde la que se abrio (o de la ficha, con el enlace
 * directo). `vez` cuenta las aperturas: cada una monta su modal, que sigue montado al
 * cerrar para irse animado.
 */
export function ArenaEncima({
  slug,
  vez,
  abierto,
  alCerrar,
}: {
  slug: string;
  vez: number;
  abierto: boolean;
  alCerrar: () => void;
}) {
  const yo = useBrute(slug);
  return (
    <ArenaModal
      key={vez}
      slug={slug}
      yo={yo}
      vez={vez}
      // Sin peleon no se abre: con el enlace directo, ya lo dice la ficha de debajo.
      abierto={abierto && !yo.isError}
      alCerrar={alCerrar}
    />
  );
}

/**
 * El modal de elegir rival. Tus cifras van en el pie, junto al boton, para comparar sin
 * perderlas al bajar por la lista.
 */
function ArenaModal({
  slug,
  yo,
  vez,
  abierto,
  alCerrar,
}: {
  slug: string;
  yo: Yo;
  vez: number;
  abierto: boolean;
  alCerrar: () => void;
}) {
  const arena = useArena(slug, yo, vez);
  const { fight, elegido } = arena;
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
      junto={<AyudaPeleas />}
      className="arena-modal"
      pie={
        <>
          <ErrorAlPelear fight={fight} />
          <MisCifras yo={yo} />
          <Boton
            tipo="principal"
            disabled={fight.isPending || elegido === undefined}
            onClick={() => {
              if (elegido !== undefined) fight.mutate(elegido.slug);
            }}
          >
            {textoDePelear(arena)}
          </Boton>
        </>
      }
    >
      <Filtro arena={arena} />
      <Rivales arena={arena} />
    </Modal>
  );
}
