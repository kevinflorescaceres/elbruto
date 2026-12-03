/**
 * /claim/<token> y /entrar/<token> llevan una llave en la URL. Al abrirlas, la
 * llave pasa al estado del historial y la barra queda en /claim o /entrar: asi no
 * se queda en el historial ni en las sugerencias de la barra de quien use ese
 * navegador despues. El estado sobrevive a recargar la pagina.
 */
import { useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';

export function tokenDe(deRuta: string | undefined, estado: unknown): string {
  if (deRuta !== undefined) return deRuta;
  if (typeof estado !== 'object' || estado === null) return '';
  const token = (estado as Record<string, unknown>).token;
  return typeof token === 'string' ? token : '';
}

/** El token de la pagina, sacandolo de la URL. Vacio si no hay ninguno. */
export function useTokenOculto(base: 'claim' | 'entrar'): string {
  const { token: deRuta } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (deRuta !== undefined) {
      void navigate(`/${base}`, { replace: true, state: { token: deRuta } });
    }
  }, [base, deRuta, navigate]);
  return tokenDe(deRuta, location.state);
}
