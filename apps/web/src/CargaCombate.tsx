/** La repeticion de un combate antes de tenerlo: mientras llega, si no existe y si fallo. */
import { Link } from 'react-router';
import { ApiError } from './api.js';
import { NadieAqui } from './Escenario.js';
import { Esqueleto, Hueco } from './Esqueleto.js';
import { Boton, Pagina } from './ui.js';

export function CargaCombate({
  error,
  reintentar,
  volver,
  ir,
  conBajada = false,
}: {
  /** Nulo: aun esta llegando. */
  error: Error | null;
  reintentar: () => void;
  volver: { a: string; texto: string };
  /** El enlace si no se puede ver: «Ir al 2v2». */
  ir: string;
  /** La cabecera de verdad lleva una frase: se le guarda el sitio. */
  conBajada?: boolean;
}) {
  if (error === null)
    return (
      <Pagina
        sinAvisos
        pegada
        esperando
        volver={volver}
        cabecera={{
          titulo: (
            <>
              <span className="solo-lector">Combate</span>
              <Hueco ancho="min(16rem, 80%)" />
            </>
          ),
          ...(conBajada && { bajada: <Hueco ancho="11rem" /> }),
          compacta: true,
        }}
      >
        <Esqueleto forma="combate" />
      </Pagina>
    );
  const noExiste = error instanceof ApiError && error.status === 404;
  const salida = (
    <div className="fila">
      {!noExiste && (
        <Boton tipo="principal" onClick={reintentar}>
          Reintentar
        </Boton>
      )}
      <Link to={volver.a} className={noExiste ? 'boton' : undefined}>
        {ir}
      </Link>
    </div>
  );
  return (
    <Pagina sinAvisos>
      {noExiste ? (
        <NadieAqui titulo="Ese combate no existe">{salida}</NadieAqui>
      ) : (
        <>
          <h1>No se ha podido cargar el combate</h1>
          {salida}
        </>
      )}
    </Pagina>
  );
}
