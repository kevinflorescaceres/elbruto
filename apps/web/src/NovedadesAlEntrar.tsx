import { useEffect, useState } from 'react';
import type { NovedadesModal } from './NovedadesModal.js';
import type { SaludoNavidad } from './SaludoNavidad.js';
import { haySaludo } from './navidad.js';
import { hayNovedad, leerVista } from './novedadesVista.js';
import { leerOpciones } from './opciones.js';

/**
 * Baja el modal de novedades, con todos sus textos, solo si hay algo que ensenar. Sin
 * `lazy`: si la bajada falla, la pagina sigue igual y se reintenta en la siguiente.
 * En Navidad, antes va el saludo; quien apago las novedades al entrar tampoco lo ve.
 */
export function NovedadesAlEntrar({ alCerrar }: { alCerrar: () => void }) {
  // Una vez bajado sigue montado, para que al cerrarlo se vaya animado.
  const [Modal, setModal] = useState<typeof NovedadesModal | null>(null);
  const [Saludo, setSaludo] = useState<typeof SaludoNavidad | null>(null);
  const [saludado, setSaludado] = useState(() => !haySaludo());

  useEffect(() => {
    if (saludado || !leerOpciones().novedadesAlEntrar) return;
    let vivo = true;
    import('./SaludoNavidad.js')
      .then((m) => {
        if (vivo) setSaludo(() => m.SaludoNavidad);
      })
      .catch(() => {
        if (vivo) setSaludado(true);
      });
    return () => {
      vivo = false;
    };
  }, [saludado]);

  // A la vez que el saludo, para que al cerrarlo ya esten.
  useEffect(() => {
    if (!leerOpciones().novedadesAlEntrar || !hayNovedad(leerVista())) return;
    let vivo = true;
    import('./NovedadesModal.js')
      .then((m) => {
        if (vivo) setModal(() => m.NovedadesModal);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  if (!saludado) return Saludo === null ? null : <Saludo alCerrar={() => setSaludado(true)} />;
  return Modal === null ? null : <Modal alCerrar={alCerrar} />;
}
