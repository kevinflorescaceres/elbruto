/**
 * Activar los avisos push, los de medianoche y los del torneo a la vez: la casilla de
 * /opciones y el boton «Avísame» junto a «Por hoy se acabó» y en /torneo. El estado es de
 * este navegador.
 */
import { useEffect, useState } from 'react';
import { Ayuda } from './PistaToque.js';
import {
  activarPush,
  desactivarPush,
  estadoPush,
  explicacionPush,
  type EstadoPush,
} from './push.js';

/** Cambiarlo en un sitio repinta los demas (varias tarjetas de la portada). */
const EVENTO = 'camorra:push';

function useEstadoPush(): [EstadoPush | null, (nuevo: EstadoPush) => void] {
  const [estado, setEstado] = useState<EstadoPush | null>(null);
  useEffect(() => {
    let vivo = true;
    const leer = () => {
      estadoPush()
        .then((e) => vivo && setEstado(e))
        .catch(() => vivo && setEstado('sin-servidor'));
    };
    leer();
    window.addEventListener(EVENTO, leer);
    return () => {
      vivo = false;
      window.removeEventListener(EVENTO, leer);
    };
  }, []);
  const cambiar = (nuevo: EstadoPush) => {
    setEstado(nuevo);
    window.dispatchEvent(new Event(EVENTO));
  };
  return [estado, cambiar];
}

export function AvisarPeleas({
  modo,
  alActivar = 'Te avisaremos a medianoche.',
}: {
  modo: 'casilla' | 'boton';
  /** Lo que queda en el sitio del boton. */
  alActivar?: string;
}) {
  const [estado, setEstado] = useEstadoPush();
  const [ocupado, setOcupado] = useState(false);
  // Lo que paso al pulsar: tras pedir el permiso, el boton no puede irse sin decir por que.
  const [intento, setIntento] = useState<EstadoPush | null>(null);
  const [fallo, setFallo] = useState(false);

  if (estado === null || estado === 'sin-servidor') return null;

  const activar = async () => {
    setOcupado(true);
    setFallo(false);
    try {
      const nuevo = await activarPush();
      setIntento(nuevo);
      setEstado(nuevo);
    } catch {
      setFallo(true);
    } finally {
      setOcupado(false);
    }
  };

  const desactivar = async () => {
    setOcupado(true);
    setFallo(false);
    try {
      await desactivarPush();
      setEstado('apagado');
    } catch {
      setFallo(true);
    } finally {
      setOcupado(false);
    }
  };

  const errorRed = fallo && (
    <span className="apagado" role="alert">
      No se pudo cambiar el aviso. Prueba otra vez.
    </span>
  );

  if (modo === 'boton') {
    if (intento === 'activo') return <span className="apagado">{alActivar}</span>;
    const porQue = intento === null ? null : explicacionPush(intento);
    if (porQue !== null) return <span className="apagado">{porQue}</span>;
    if (estado !== 'apagado') return null;
    return (
      <>
        <button type="button" className="boton-texto" disabled={ocupado} onClick={activar}>
          Avísame
        </button>
        {errorRed}
      </>
    );
  }

  const porQue = explicacionPush(estado);
  if (estado === 'sin-soporte') {
    return (
      <p className="ajuste">
        <span>
          <strong>Avisarme de mis peleas</strong>
          <span className="apagado">{porQue}</span>
        </span>
      </p>
    );
  }

  return (
    // El «?» va fuera de la etiqueta: dentro, tocarlo seria tambien tocar la casilla.
    <div className="ajuste-fila">
      <label className="ajuste">
        <input
          type="checkbox"
          checked={estado === 'activo'}
          disabled={ocupado || porQue !== null}
          onChange={(e) => void (e.target.checked ? activar() : desactivar())}
        />
        <span>
          <strong>Avisarme de mis peleas</strong>
          <span className="apagado">
            {porQue ?? 'A medianoche, si ayer peleaste, y en cada ronda del torneo que juegues.'}
          </span>
          {errorRed}
        </span>
      </label>
      {porQue === null && (
        <Ayuda
          nombre="Cómo llega el aviso"
          texto="Te llega a este dispositivo aunque no tengas Camorra abierto."
        />
      )}
    </div>
  );
}
