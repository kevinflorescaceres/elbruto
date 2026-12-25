/** Lo de hoy y lo de siempre: dos paginas, cada una con su direccion, y una fila de pestanas. */
import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router';

/** Se llego por una pestana: la pagina se monta otra vez y, sin esto, el foco se perderia. */
let porPestana = false;

export function SeccionesRanking() {
  const caja = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!porPestana) return;
    porPestana = false;
    caja.current?.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
  }, []);
  const alElegir = (): void => {
    porPestana = true;
  };
  return (
    <nav ref={caja} className="cabecera-secciones" aria-label="Qué ranking ver">
      <NavLink to="/ranking/hoy" onClick={alElegir}>
        Hoy
      </NavLink>
      <NavLink to="/ranking" end onClick={alElegir}>
        Histórico
      </NavLink>
    </nav>
  );
}
