/**
 * El enlace de acceso del correo. No entra al abrirse: los antivirus del correo
 * abren los enlaces para revisarlos y lo gastarian. Entrar es un boton.
 */
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../api.js';
import { useTokenOculto } from '../tokenOculto.js';
import { useCuenta } from '../hooks.js';
import { Boton, Pagina, Tarjeta } from '../ui.js';
import { CambiarClave, ElegirAdopcion, Fallo, useAlEntrar } from './Cuenta.js';

export function EntrarPage() {
  const token = useTokenOculto('entrar');
  const alEntrar = useAlEntrar();
  const { cuenta } = useCuenta();
  const [adoptar, setAdoptar] = useState(false);
  // A que cuenta lleva, antes de gastarlo: quien abre un enlace que le han pasado
  // ve que no es su correo.
  const vista = useQuery({
    queryKey: ['enlace', token],
    queryFn: () => api.loginLinkPreview(token),
    retry: false,
    enabled: token !== '',
  });
  const entrar = useMutation({
    mutationFn: () => api.useLoginLink(token, adoptar),
    onSuccess: alEntrar,
  });

  if (entrar.isSuccess)
    return (
      <Pagina cabecera={{ titulo: 'Ya estás dentro' }}>
        <Tarjeta>
          <p>
            Has entrado como <strong>{entrar.data.account?.email}</strong>.
          </p>
          <div className="fila">
            <Link to="/mis-peleones" className="boton principal">
              Mis peleones
            </Link>
          </div>
        </Tarjeta>
        <CambiarClave titulo="Pon una contraseña nueva (si quieres)" />
      </Pagina>
    );

  return (
    <Pagina cabecera={{ titulo: 'Entrar en Camorra' }}>
      <Tarjeta>
        {vista.data !== undefined && (
          <p>
            {vista.data.crea
              ? 'Con este enlace creas la cuenta'
              : 'Con este enlace entras en la cuenta'}{' '}
            <strong>{vista.data.email}</strong> en este navegador. Si no es tu correo, no sigas.
          </p>
        )}
        {vista.data !== undefined && !vista.data.tuyo && (
          <ElegirAdopcion adoptar={adoptar} setAdoptar={setAdoptar} />
        )}
        {vista.isPending && token !== '' && <p className="apagado">Comprobando el enlace…</p>}
        {/* Sin token: /entrar abierto a mano, o un historial sin su estado. */}
        {token === '' && (
          <p className="apagado">
            {cuenta === null
              ? 'Ese enlace no vale. Pide otro.'
              : 'Ese enlace no vale, pero ya estás dentro.'}
          </p>
        )}
        {token !== '' && vista.error === null && entrar.error === null ? (
          <div className="fila">
            <Boton
              tipo="principal"
              onClick={() => entrar.mutate()}
              disabled={entrar.isPending || vista.data === undefined}
            >
              Entrar
            </Boton>
          </div>
        ) : (
          <>
            <Fallo error={entrar.error ?? vista.error} />
            <div className="fila">
              {/* Con sesion, /cuenta enseña la cuenta y no ofrece pedir enlace. */}
              {cuenta === null ? (
                <Link to="/cuenta?modo=enlace" className="boton principal">
                  Pedir otro enlace
                </Link>
              ) : (
                <Link to="/cuenta" className="boton principal">
                  Ir a tu cuenta
                </Link>
              )}
            </div>
          </>
        )}
      </Tarjeta>
    </Pagina>
  );
}
