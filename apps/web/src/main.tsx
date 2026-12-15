import { lazy, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { Pagina } from './ui.js';
import { NadieAqui } from './Escenario.js';
import { Home } from './pages/Home.js';
import { BrutePage } from './pages/Brute.js';
import { ArenaPage } from './pages/Arena.js';
import { LevelUpPage } from './pages/LevelUp.js';
import { FightPage } from './pages/Fight.js';
import { ClaimPage } from './pages/Claim.js';
import { CuentaPage } from './pages/Cuenta.js';
import { EntrarPage } from './pages/Entrar.js';
import { LegalPage } from './pages/Legal.js';
import { RankingPage } from './pages/Ranking.js';
import { NovedadesPage } from './pages/Novedades.js';
import { GlosarioPage } from './pages/Glosario.js';
import { DuosPage } from './pages/Duos.js';
import { MisPeleonesPage } from './pages/MisPeleones.js';
import { DuoFightPage } from './pages/DuoFight.js';
import { OpcionesPage } from './pages/Opciones.js';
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
import { z } from 'zod';

// Zod 4 compila los esquemas con new Function si puede. La CSP no lo permite
// (app.ts) y Zod vuelve solo al modo sin compilar; asi ni lo intenta.
z.config({ jitless: true });

// Solo en desarrollo: en el build, `import.meta.env.DEV` es `false` y Vite
// quita la ruta y el trozo entero.
const DevCombatePage = import.meta.env.DEV
  ? lazy(() => import('./pages/DevCombate.js').then((m) => ({ default: m.DevCombatePage })))
  : null;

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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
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
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
