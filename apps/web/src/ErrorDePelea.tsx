import { useEffect, useRef } from 'react';
import { ApiError } from './api.js';

/** Por que no se pudo pelear. Se trae a la vista: en un telefono chico cae bajo el borde del modal. */
export function ErrorDePelea({ error }: { error: Error }) {
  const texto = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    // Con llaves: en Chromium nuevo devuelve una promesa, y React la tomaria por la limpieza.
    void texto.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);
  return (
    <p ref={texto} className="error error-pelea" role="alert">
      {error instanceof ApiError ? error.message : 'No se ha podido pelear'}
    </p>
  );
}
