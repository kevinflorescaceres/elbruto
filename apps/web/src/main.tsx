// El primero: tiene que correr antes de que se cree ningun esquema.
import './zodSinEval.js';
import {
  isValidElement,
  lazy,
  StrictMode,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  BrowserRouter,
  createRoutesFromElements,
  Link,
  matchPath,
  matchRoutes,
  Route,
  useLocation,
  useNavigate,
  useNavigationType,
  useRoutes,
} from 'react-router';
import { Pagina, Tapada, type ConFondo } from './ui.js';
import { bajarPagina } from './trozos.js';
import { NadieAqui } from './Escenario.js';
import { Home } from './pages/Home.js';
import { ErrorBoundary } from './ErrorBoundary.js';
// Las letras se sirven desde aqui, sin pedirlas a Google: solo los cinco pesos que se
// usan (ARTE-Y-TOKENS.md §2.2). SIL OFL, anotada en CREDITS.md.
import '@fontsource/alegreya/700.css';
import '@fontsource/alegreya/800.css';
// Solo para algun titulo en cursiva (las cuentas pendientes de la ficha).
import '@fontsource/alegreya/700-italic.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './styles.css';
import { datosDelHtml } from './api.js';
import { Esqueleto } from './Esqueleto.js';
import { paginaAparte, type PaginaAparte } from './pagina.js';

// Solo en desarrollo: en el build, `import.meta.env.DEV` es `false` y Vite
// quita la ruta y el trozo entero.
const DevCombatePage = import.meta.env.DEV
  ? lazy(() => import('./pages/DevCombate.js').then((m) => ({ default: m.DevCombatePage })))
  : null;

/*
 * Cada pagina en su trozo, salvo la portada: es por donde entra casi todo el mundo y
 * no puede esperar a otro viaje. El resto se baja al ir a ella, o antes (`adelantar`).
 * El servidor anuncia en el HTML el trozo de la ruta: pagina nueva, entrada en `RUTAS`
 * (apps/server/src/web.ts).
 */
const BrutePage = paginaAparte(
  () => import('./pages/Brute.js'),
  (m) => m.BrutePage,
);
// El modal de la arena: va encima de cualquier pagina, fuera de las rutas.
const bajarArena = () => import('./pages/Arena.js');
const ArenaEncima = lazy(async () => ({ default: (await bajarPagina(bajarArena)).ArenaEncima }));
const LevelUpPage = paginaAparte(
  () => import('./pages/LevelUp.js'),
  (m) => m.LevelUpPage,
);
const FightPage = paginaAparte(
  () => import('./pages/Fight.js'),
  (m) => m.FightPage,
);
const ClaimPage = paginaAparte(
  () => import('./pages/Claim.js'),
  (m) => m.ClaimPage,
);
const CuentaPage = paginaAparte(
  () => import('./pages/Cuenta.js'),
  (m) => m.CuentaPage,
);
const EntrarPage = paginaAparte(
  () => import('./pages/Entrar.js'),
  (m) => m.EntrarPage,
);
const LegalPage = paginaAparte(
  () => import('./pages/Legal.js'),
  (m) => m.LegalPage,
);
const RankingPage = paginaAparte(
  () => import('./pages/Ranking.js'),
  (m) => m.RankingPage,
);
const RankingHoyPage = paginaAparte(
  () => import('./pages/RankingHoy.js'),
  (m) => m.RankingHoyPage,
);
const CompetenciaPage = paginaAparte(
  () => import('./pages/Competencia.js'),
  (m) => m.CompetenciaPage,
);
const NovedadesPage = paginaAparte(
  () => import('./pages/Novedades.js'),
  (m) => m.NovedadesPage,
);
const GlosarioPage = paginaAparte(
  () => import('./pages/Glosario.js'),
  (m) => m.GlosarioPage,
);
const ComoSeJuegaPage = paginaAparte(
  () => import('./pages/ComoSeJuega.js'),
  (m) => m.ComoSeJuegaPage,
);
const DuosPage = paginaAparte(
  () => import('./pages/Duos.js'),
  (m) => m.DuosPage,
);
const MisPeleonesPage = paginaAparte(
  () => import('./pages/MisPeleones.js'),
  (m) => m.MisPeleonesPage,
);
const MisLogrosPage = paginaAparte(
  () => import('./pages/MisLogros.js'),
  (m) => m.MisLogrosPage,
);
const DuoFightPage = paginaAparte(
  () => import('./pages/DuoFight.js'),
  (m) => m.DuoFightPage,
);
// Las opciones, tambien encima de cualquier pagina.
const bajarOpciones = () => import('./pages/Opciones.js');
const OpcionesEncima = lazy(async () => ({
  default: (await bajarPagina(bajarOpciones)).OpcionesEncima,
}));

/**
 * Un rato despues de cargar, con el navegador libre, baja lo que se suele abrir
 * despues (la ficha, la arena, el combate y la subida): ir a ellas no espera a la red.
 * Antes no: le quitaria sitio a lo que pide la pagina que se esta abriendo.
 */
function adelantar(): () => void {
  const bajar = (): void => {
    // Si falla, ya se intentara al ir a la pagina.
    for (const pagina of [BrutePage, FightPage, LevelUpPage])
      pagina.adelantar().catch(() => undefined);
    bajarArena().catch(() => undefined);
  };
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const tras = (): void => {
    reloj = setTimeout(() => {
      if ('requestIdleCallback' in window) window.requestIdleCallback(bajar, { timeout: 4000 });
      else bajar();
    }, 2500);
  };
  if (document.readyState === 'complete') tras();
  else window.addEventListener('load', tras, { once: true });
  return () => {
    window.removeEventListener('load', tras);
    clearTimeout(reloj);
  };
}

function Adelantar() {
  useEffect(adelantar, []);
  return null;
}

/** Mientras baja el trozo. Sin avisos: los abre la pagina de verdad, no esta que se va. */
function Esperando() {
  return (
    <Pagina sinAvisos esperando>
      <Esqueleto forma="lista" />
    </Pagina>
  );
}

// Un 403 o un 404 no se arreglan repitiendo la peticion.
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

function NotFound() {
  return (
    <Pagina>
      <NadieAqui titulo="Por aquí no hay nada">
        <p className="apagado">Esa dirección no lleva a ningún sitio.</p>
        <Link to="/" className="boton">
          Volver al principio
        </Link>
      </NadieAqui>
    </Pagina>
  );
}

const rutas = createRoutesFromElements(
  <>
    <Route path="/" element={<Home />} />
    <Route path="/b/:slug" element={<BrutePage />} />
    {/* `/b/:slug/arena` no va aqui: es un modal encima de otra pagina (Rutas). */}
    <Route path="/b/:slug/level-up" element={<LevelUpPage />} />
    <Route path="/fight/:id" element={<FightPage />} />
    <Route path="/claim/:token" element={<ClaimPage />} />
    <Route path="/claim" element={<ClaimPage />} />
    <Route path="/cuenta" element={<CuentaPage />} />
    <Route path="/entrar/:token" element={<EntrarPage />} />
    <Route path="/entrar" element={<EntrarPage />} />
    <Route path="/reclutar/:slug" element={<Home />} />
    <Route path="/mis-peleones" element={<MisPeleonesPage />} />
    <Route path="/mis-logros" element={<MisLogrosPage />} />
    <Route path="/competencia" element={<CompetenciaPage />} />
    <Route path="/ranking" element={<RankingPage />} />
    <Route path="/ranking/hoy" element={<RankingHoyPage />} />
    <Route path="/2v2" element={<DuosPage />} />
    <Route path="/2v2/:id" element={<DuoFightPage />} />
    <Route path="/novedades" element={<NovedadesPage />} />
    <Route path="/glosario" element={<GlosarioPage />} />
    <Route path="/como-se-juega" element={<ComoSeJuegaPage />} />
    <Route path="/legal" element={<LegalPage />} />
    {/* `/opciones` tampoco: es un modal encima de otra pagina (Rutas). */}
    {DevCombatePage !== null && <Route path="/dev/combate/:semilla" element={<DevCombatePage />} />}
    <Route path="*" element={<NotFound />} />
  </>,
);

/**
 * El router cambia de pagina sin recargar, y la nueva heredaba el scroll de la anterior.
 * Con «atras» y «adelante» no se toca: lo repone el navegador. Antes de pintar y antes de los
 * `useEffect` de la pagina, que son los que bajan a un ancla (Glosario, ComoSeJuega).
 */
function useEmpezarArriba(pagina: string): void {
  const tipo = useNavigationType();
  const anterior = useRef(pagina);
  useLayoutEffect(() => {
    if (anterior.current === pagina) return;
    anterior.current = pagina;
    if (tipo !== 'POP') window.scrollTo(0, 0);
  }, [pagina, tipo]);
}

/**
 * `/b/:slug/arena` no cambia de pagina: debajo sigue la de antes (el
 * `fondo` que guarda `BuscarPelea`) y el modal se abre encima. Con el enlace directo o una
 * recarga sin fondo, debajo va la ficha. Asi «atras» lo cierra y la pagina no se monta
 * otra vez. Lo mismo `/opciones`, que sin fondo va encima de la portada.
 */
function Rutas() {
  const aqui = useLocation();
  const navigate = useNavigate();
  const slug = matchPath('/b/:slug/arena', aqui.pathname)?.params.slug;
  const encima = slug !== undefined;
  const fondo = (aqui.state as Partial<ConFondo> | null)?.fondo;
  const enOpciones = matchPath('/opciones', aqui.pathname) !== null;
  const sinFondo = encima ? `/b/${slug}` : '/';
  const debajo =
    encima || enOpciones ? (fondo ?? { ...aqui, pathname: sinFondo, state: null }) : aqui;
  // Siempre con la direccion: sin ella `useRoutes` no envuelve las paginas en su propio
  // contexto, y al abrir el modal cambiaria el arbol y la pagina se montaria otra vez.
  const paginas = useRoutes(rutas, debajo);
  useEmpezarArriba(debajo.pathname);

  // Cada apertura monta su modal; al cerrar sigue montado, para irse animado, mientras
  // no se cambie de pagina: cerrado, sus tarjetas seguirian en el DOM de la siguiente.
  const [arena, setArena] = useState({ abierta: false, vez: 0, slug: '', sobre: '' });
  if (encima !== arena.abierta)
    setArena({
      abierta: encima,
      vez: encima ? arena.vez + 1 : arena.vez,
      slug: slug ?? arena.slug,
      sobre: encima ? debajo.pathname : arena.sobre,
    });
  const montada = arena.vez > 0 && (encima || debajo.pathname === arena.sobre);

  // Cada apertura las lee otra vez: se cambian tambien desde los avisos.
  const [opciones, setOpciones] = useState({ abiertas: false, vez: 0 });
  if (enOpciones !== opciones.abiertas)
    setOpciones({ abiertas: enOpciones, vez: enOpciones ? opciones.vez + 1 : opciones.vez });

  const cerrar = () => {
    // Con «atras» ya se ha salido de la arena, y el modal avisa igual al cerrarse.
    if (!encima && !enOpciones) return;
    // Con fondo se deshace el paso; sin el (enlace directo), se cambia por la ficha. Asi
    // el historial no guarda dos veces lo mismo.
    void (fondo !== undefined ? navigate(-1) : navigate(sinFondo, { replace: true }));
  };
  return (
    <Tapada.Provider value={encima ? 'Elige rival' : enOpciones ? 'Opciones' : null}>
      {paginas}
      {montada && (
        <Suspense fallback={null}>
          <ArenaEncima
            key={arena.vez}
            slug={arena.slug}
            vez={arena.vez}
            abierto={encima}
            alCerrar={cerrar}
          />
        </Suspense>
      )}
      {opciones.vez > 0 && (
        <Suspense fallback={null}>
          <OpcionesEncima key={opciones.vez} abierto={enOpciones} alCerrar={cerrar} />
        </Suspense>
      )}
    </Tapada.Provider>
  );
}

/** La pagina de la direccion con la que se entra, si va en su propio trozo. */
function paginaDeEntrada(): PaginaAparte | null {
  const { pathname } = window.location;
  // Con la arena se pinta la ficha y el modal llega despues (Rutas).
  const slug = matchPath('/b/:slug/arena', pathname)?.params.slug;
  const pagina = slug === undefined ? pathname : `/b/${slug}`;
  const elemento = matchRoutes(rutas, pagina)?.at(-1)?.route.element;
  if (!isValidElement(elemento) || typeof elemento.type !== 'function') return null;
  return 'preparar' in elemento.type ? (elemento.type as PaginaAparte) : null;
}

// Quien eres, y la pelea o la ficha si es su pagina, vienen dentro del HTML: no se espera
// otro viaje.
for (const [clave, datos] of datosDelHtml()) queryClient.setQueryData(clave, datos);

const pintar = (): void =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <Adelantar />
            <Suspense fallback={<Esperando />}>
              <Rutas />
            </Suspense>
          </BrowserRouter>
        </QueryClientProvider>
      </ErrorBoundary>
    </StrictMode>,
  );

// Con el trozo en la mano, la primera pagina se pinta sin pasar por la espera. Si no
// baja, se pinta igual: lo volvera a intentar y, si no puede, saldra el error.
const entrada = paginaDeEntrada();
if (entrada === null) pintar();
else void entrada.preparar().then(pintar, pintar);
