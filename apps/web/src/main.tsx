import { lazy, StrictMode, Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router';
import { Pagina } from './ui.js';
import { NadieAqui } from './Escenario.js';
import { Home } from './pages/Home.js';
import { ErrorBoundary } from './ErrorBoundary.js';
import { Esqueleto, type FormaEsqueleto } from './Esqueleto.js';
// Las letras se sirven desde aqui, sin pedirlas a Google: solo los pesos que se usan
// (apps/web/DESIGN.md, Typography). SIL OFL, anotadas en CREDITS.md.
import '@fontsource/abril-fatface/400.css';
import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/700.css';
import '@fontsource/fjalla-one/400.css';
import '@fontsource/alfa-slab-one/400.css';
import './styles.css';
import { seguirLaHora } from './fondo.js';
import { meInicial } from './api.js';
import { z } from 'zod';

// Zod 4 compila los esquemas con new Function si puede. La CSP no lo permite
// (app.ts) y Zod vuelve solo al modo sin compilar; asi ni lo intenta.
z.config({ jitless: true });

// Solo en desarrollo: en el build, `import.meta.env.DEV` es `false` y Vite
// quita la ruta y el trozo entero.
const DevCombatePage = import.meta.env.DEV
  ? lazy(() => import('./pages/DevCombate.js').then((m) => ({ default: m.DevCombatePage })))
  : null;

/*
 * Cada pagina en su trozo, salvo la portada: es por donde entra casi todo el mundo y
 * no puede esperar a otro viaje. El resto se baja al ir a ella, o antes (`adelantar`).
 */
const carga = {
  ficha: () => import('./pages/Brute.js'),
  arena: () => import('./pages/Arena.js'),
  subida: () => import('./pages/LevelUp.js'),
  combate: () => import('./pages/Fight.js'),
  claim: () => import('./pages/Claim.js'),
  cuenta: () => import('./pages/Cuenta.js'),
  entrar: () => import('./pages/Entrar.js'),
  legal: () => import('./pages/Legal.js'),
  ranking: () => import('./pages/Ranking.js'),
  novedades: () => import('./pages/Novedades.js'),
  glosario: () => import('./pages/Glosario.js'),
  duos: () => import('./pages/Duos.js'),
  misPeleones: () => import('./pages/MisPeleones.js'),
  duo: () => import('./pages/DuoFight.js'),
  opciones: () => import('./pages/Opciones.js'),
};

const BrutePage = lazy(() => carga.ficha().then((m) => ({ default: m.BrutePage })));
const ArenaPage = lazy(() => carga.arena().then((m) => ({ default: m.ArenaPage })));
const LevelUpPage = lazy(() => carga.subida().then((m) => ({ default: m.LevelUpPage })));
const FightPage = lazy(() => carga.combate().then((m) => ({ default: m.FightPage })));
const ClaimPage = lazy(() => carga.claim().then((m) => ({ default: m.ClaimPage })));
const CuentaPage = lazy(() => carga.cuenta().then((m) => ({ default: m.CuentaPage })));
const EntrarPage = lazy(() => carga.entrar().then((m) => ({ default: m.EntrarPage })));
const LegalPage = lazy(() => carga.legal().then((m) => ({ default: m.LegalPage })));
const RankingPage = lazy(() => carga.ranking().then((m) => ({ default: m.RankingPage })));
const NovedadesPage = lazy(() => carga.novedades().then((m) => ({ default: m.NovedadesPage })));
const GlosarioPage = lazy(() => carga.glosario().then((m) => ({ default: m.GlosarioPage })));
const DuosPage = lazy(() => carga.duos().then((m) => ({ default: m.DuosPage })));
const MisPeleonesPage = lazy(() =>
  carga.misPeleones().then((m) => ({ default: m.MisPeleonesPage })),
);
const DuoFightPage = lazy(() => carga.duo().then((m) => ({ default: m.DuoFightPage })));
const OpcionesPage = lazy(() => carga.opciones().then((m) => ({ default: m.OpcionesPage })));

/**
 * Un rato despues de cargar, con el navegador libre, baja lo que se suele abrir
 * despues (la ficha, la arena, el combate y la subida): ir a ellas no espera a la red.
 * Antes no: le quitaria sitio a lo que pide la pagina que se esta abriendo.
 */
function adelantar(): () => void {
  const bajar = (): void => {
    for (const trozo of [carga.ficha, carga.arena, carga.combate, carga.subida]) {
      // Si falla, ya se intentara al ir a la pagina.
      trozo().catch(() => undefined);
    }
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

/** La forma de la espera segun a donde se va. */
function formaDe(ruta: string): FormaEsqueleto {
  if (ruta === '/' || ruta.startsWith('/reclutar/')) return 'portada';
  if (/^\/b\/[\w-]+$/.test(ruta)) return 'ficha';
  if (ruta.startsWith('/fight/') || /^\/2v2\/.+/.test(ruta)) return 'combate';
  return 'lista';
}

function Esperando() {
  const { pathname } = useLocation();
  const forma = formaDe(pathname);
  return (
    // Sin avisos: los abre la pagina de verdad. Abiertos aqui, se desmontarian al llegar ella.
    <Pagina
      sinAvisos
      ancha={forma === 'ficha'}
      pegada={forma === 'combate'}
      esperando={forma === 'portada' ? undefined : forma === 'lista' ? 'letrero' : 'compacta'}
    >
      <Esqueleto forma={forma} />
    </Pagina>
  );
}

function Adelantar() {
  useEffect(adelantar, []);
  return null;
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

// Quien eres viene dentro del HTML: la primera pagina no espera a /api/me. Fresco
// unos segundos, para que montar la pagina no lo vuelva a pedir enseguida.
const me = meInicial();
if (me !== null) queryClient.setQueryData(['me'], me);

// Antes de pintar: si no, el primer fotograma sale sin el fondo de la hora.
seguirLaHora();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Adelantar />
          <Suspense fallback={<Esperando />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/b/:slug" element={<BrutePage />} />
              <Route path="/b/:slug/arena" element={<ArenaPage />} />
              <Route path="/b/:slug/level-up" element={<LevelUpPage />} />
              <Route path="/fight/:id" element={<FightPage />} />
              <Route path="/claim/:token" element={<ClaimPage />} />
              <Route path="/claim" element={<ClaimPage />} />
              <Route path="/cuenta" element={<CuentaPage />} />
              <Route path="/entrar/:token" element={<EntrarPage />} />
              <Route path="/entrar" element={<EntrarPage />} />
              <Route path="/reclutar/:slug" element={<Home />} />
              <Route path="/mis-peleones" element={<MisPeleonesPage />} />
              <Route path="/ranking" element={<RankingPage />} />
              <Route path="/2v2" element={<DuosPage />} />
              <Route path="/2v2/:id" element={<DuoFightPage />} />
              <Route path="/novedades" element={<NovedadesPage />} />
              <Route path="/glosario" element={<GlosarioPage />} />
              <Route path="/legal" element={<LegalPage />} />
              <Route path="/opciones" element={<OpcionesPage />} />
              {DevCombatePage !== null && (
                <Route path="/dev/combate/:semilla" element={<DevCombatePage />} />
              )}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
