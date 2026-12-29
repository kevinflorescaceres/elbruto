import { useEffect, useState } from 'react';

/** Lo que falta para un instante, con dos cifras cada parte. Pasado, todo a cero. */
export function partesDeCuenta(hasta: number, ahora: number): { h: string; m: string; s: string } {
  const segundos = Math.max(0, Math.floor((hasta - ahora) / 1000));
  const dos = (n: number): string => String(n).padStart(2, '0');
  return {
    h: dos(Math.floor(segundos / 3600)),
    m: dos(Math.floor((segundos % 3600) / 60)),
    s: dos(segundos % 60),
  };
}

export type Prisa = 'hora' | 'final';

/** La ultima hora antes del cierre, y los ultimos 10 minutos. Nulo: queda mas, o ya cerro. */
export function prisaDe(hasta: number, ahora: number): Prisa | null {
  const minutos = (hasta - ahora) / 60_000;
  if (!(minutos > 0 && minutos <= 60)) return null;
  return minutos > 10 ? 'hora' : 'final';
}

/** La hora de ahora, cada segundo. */
export function useAhora(): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    // Un tick por segundo basta: lo que se enseña son minutos salvo al final.
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return ahora;
}

/** Lo que falta para un instante, en palabras. */
function faltan(hasta: number, ahora: number): string {
  const segundos = Math.max(0, Math.floor((hasta - ahora) / 1000));
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  const s = segundos % 60;
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min ${s} s`;
  return `${s} s`;
}

/**
 * Cuenta atrás hasta que vuelven las peleas. Da algo concreto a lo que volver
 * en vez de un "ya no te quedan" sin más.
 */
export function Cuenta({ hasta }: { hasta: string }) {
  const objetivo = new Date(hasta).getTime();
  const ahora = useAhora();

  if (Number.isNaN(objetivo)) return null;
  if (objetivo <= ahora) return <>ya mismo</>;
  return <>{faltan(objetivo, ahora)}</>;
}

/** Lo que queda de competencia: cambia de color en la ultima hora y late al final. */
export function CuentaCierre({ hasta }: { hasta: string }) {
  const prisa = prisaDe(new Date(hasta).getTime(), useAhora());
  return (
    <span className="cuenta-cierre" data-prisa={prisa ?? undefined}>
      <Cuenta hasta={hasta} />
    </span>
  );
}
