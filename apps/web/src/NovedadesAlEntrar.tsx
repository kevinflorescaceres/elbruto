import { useEffect, useState } from 'react';
import type { NovedadesModal } from './NovedadesModal.js';
import { hayNovedad, leerVista } from './novedadesVista.js';
import { leerOpciones } from './opciones.js';

/**
 * Baja el modal de novedades, con todos sus textos, solo si hay algo que ensenar. Sin
 * `lazy`: si la bajada falla, la pagina sigue igual y se reintenta en la siguiente.
 */
export function NovedadesAlEntrar({ alCerrar }: { alCerrar: () => void }) {
  // Una vez bajado sigue montado, para que al cerrarlo se vaya animado.
  const [Modal, setModal] = useState<typeof NovedadesModal | null>(null);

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

  return Modal === null ? null : <Modal alCerrar={alCerrar} />;
}
