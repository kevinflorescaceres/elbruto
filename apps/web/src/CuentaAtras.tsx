import { partesDeCuenta, prisaDe, useAhora } from './Cuenta.js';

/**
 * Lo que falta para que cierre la competencia del dia, en la pizarra del cartel. Sin la hora
 * aun, ocupa lo mismo: el cartel no salta al llegar. El lector de pantalla oye la hora
 * de cierre, no los segundos.
 */
export function CuentaAtras({ hasta }: { hasta: string | undefined }) {
  const ahora = useAhora();
  const cierre = hasta === undefined ? null : new Date(hasta);
  const { h, m, s } =
    cierre === null ? { h: '--', m: '--', s: '--' } : partesDeCuenta(cierre.getTime(), ahora);
  const prisa = cierre === null ? null : prisaDe(cierre.getTime(), ahora);
  return (
    <div className="pizarra cuenta-atras" data-prisa={prisa ?? undefined}>
      {cierre !== null && (
        <p className="solo-lector">
          La competencia cierra a las{' '}
          {cierre.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
        </p>
      )}
      <div aria-hidden="true">
        <p className="cuenta-atras-titulo">La competencia cierra en</p>
        <div className="cuenta-atras-cifras">
          <span>
            <b>{h}</b>h
          </span>
          <i>:</i>
          <span>
            <b>{m}</b>min
          </span>
          <i>:</i>
          <span>
            <b>{s}</b>s
          </span>
        </div>
      </div>
    </div>
  );
}
