/**
 * La cuenta, opcional: sirve para jugar con los mismos peleones en otro movil u
 * ordenador. Sin ella todo va igual que siempre, con la cookie y los enlaces.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { PASSWORD_MAX, PASSWORD_MIN, type meSchema } from '@camorra/shared';
import type { z } from 'zod/mini';
import { api } from '../api.js';
import { mensajeDeError, modoDesdeUrl, textosAdopcion, type Modo } from '../cuenta.js';
import { borrarPendientes } from '../enlacesPendientes.js';
import { useCuenta, useMe } from '../hooks.js';
import { Boton, Pagina, Tarjeta } from '../ui.js';

type Me = z.infer<typeof meSchema>;

/** Tras entrar o crear la cuenta: /me ya viene en la respuesta, y lo demas se refresca. */
export function useAlEntrar(): (me: Me) => Promise<void> {
  const queryClient = useQueryClient();
  return async (me) => {
    queryClient.setQueryData(['me'], me);
    await queryClient.invalidateQueries();
  };
}

export function Fallo({ error, id }: { error: Error | null; id?: string }) {
  if (error === null) return null;
  return (
    <p id={id} className="ayuda error" role="alert">
      {mensajeDeError(error)}
    </p>
  );
}

/**
 * Antes de entrar: si este navegador tiene peleones sin cuenta, hay que elegir si
 * se van con ella (ver `textosAdopcion`). `lista()` dice si ya se puede entrar; si
 * falta elegir, lo avisa y lleva el foco a la pregunta. Con `activa` a false no
 * se pregunta (el enlace ya es de este guardian: no hay nada que adoptar).
 */
export function useAdopcion(activa = true) {
  const me = useMe().data;
  const textos = activa ? textosAdopcion(me) : null;
  const [eleccion, setEleccion] = useState<boolean | null>(null);
  const [avisar, setAvisar] = useState(false);
  const primeraRef = useRef<HTMLInputElement>(null);
  return {
    textos,
    eleccion,
    avisar,
    primeraRef,
    adoptar: eleccion === true,
    elegir: (v: boolean) => {
      setEleccion(v);
      setAvisar(false);
    },
    lista: (): boolean => {
      if (textos === null || eleccion !== null) return true;
      setAvisar(true);
      primeraRef.current?.focus();
      return false;
    },
  };
}

type Adopcion = ReturnType<typeof useAdopcion>;

export function ElegirAdopcion({ adopcion }: { adopcion: Adopcion }) {
  const { textos, eleccion, avisar, primeraRef, elegir } = adopcion;
  if (textos === null) return null;
  return (
    <fieldset
      className="aviso-adopcion"
      aria-describedby={avisar ? 'adopcion-ayuda adopcion-falta' : 'adopcion-ayuda'}
    >
      <legend>{textos.pregunta}</legend>
      <label className="casilla">
        <input
          ref={primeraRef}
          type="radio"
          name="adoptar"
          checked={eleccion === true}
          onChange={() => elegir(true)}
        />
        {textos.pasar}
      </label>
      <label className="casilla">
        <input
          type="radio"
          name="adoptar"
          checked={eleccion === false}
          onChange={() => elegir(false)}
        />
        {textos.dejar}
      </label>
      <p id="adopcion-ayuda" className="ayuda apagado">
        {textos.ayuda}
      </p>
      {avisar && (
        <p id="adopcion-falta" className="ayuda error" role="alert">
          {textos.falta}
        </p>
      )}
    </fieldset>
  );
}

const ayudaClave = `De ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres.`;

/** Contrasena nueva para quien ya ha entrado. Tambien la usa /entrar tras el enlace. */
export function CambiarClave({ titulo }: { titulo: string }) {
  const [clave, setClave] = useState('');
  const [actual, setActual] = useState('');
  // Recien entrado con un enlace del correo no se pide: asi se recupera una clave olvidada.
  const pideActual = useCuenta().cuenta?.cambiarSinClave !== true;
  const cambiar = useMutation({
    mutationFn: () => api.changePassword(clave, pideActual ? actual : undefined),
    onSuccess: () => {
      setClave('');
      setActual('');
    },
  });

  const enviar = (e: FormEvent): void => {
    e.preventDefault();
    cambiar.mutate();
  };

  return (
    <Tarjeta>
      <form className="formulario-cuenta" onSubmit={enviar}>
        <h2>{titulo}</h2>
        {pideActual && (
          <>
            <label htmlFor="clave-actual">Contraseña actual</label>
            <input
              id="clave-actual"
              type="password"
              autoComplete="current-password"
              maxLength={PASSWORD_MAX}
              value={actual}
              onChange={(e) => setActual(e.target.value)}
              aria-describedby={
                cambiar.error ? 'clave-actual-ayuda clave-nueva-error' : 'clave-actual-ayuda'
              }
              aria-invalid={cambiar.error !== null}
              required
            />
            <p id="clave-actual-ayuda" className="ayuda apagado">
              ¿No la recuerdas? Sal y entra con un enlace al correo: después podrás cambiarla sin
              ella.
            </p>
          </>
        )}
        <label htmlFor="clave-nueva">Contraseña nueva</label>
        <input
          id="clave-nueva"
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN}
          maxLength={PASSWORD_MAX}
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          aria-describedby={
            cambiar.error ? 'clave-nueva-ayuda clave-nueva-error' : 'clave-nueva-ayuda'
          }
          aria-invalid={cambiar.error !== null}
          required
        />
        <p id="clave-nueva-ayuda" className="ayuda apagado">
          {ayudaClave} Se cerrará la sesión en tus otros dispositivos.
        </p>
        <Fallo id="clave-nueva-error" error={cambiar.error} />
        {/* Montado siempre: los lectores de pantalla no leen bien una region que nace con texto. */}
        <p role="status" className="ayuda">
          {cambiar.isSuccess
            ? 'Contraseña cambiada. Tus otros dispositivos tendrán que volver a entrar.'
            : ''}
        </p>
        <div className="fila">
          {/* Secundario: «Mis peleones» es lo principal de la pantalla. */}
          <Boton type="submit" disabled={cambiar.isPending}>
            Cambiar contraseña
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}

function Dentro({ email }: { email: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const salir = useMutation({
    mutationFn: api.logout,
    onSuccess: async () => {
      // En un movil prestado, el siguiente no debe encontrarse los enlaces.
      borrarPendientes();
      queryClient.clear();
      await navigate('/');
    },
  });

  return (
    <>
      <Tarjeta>
        <p>
          Has entrado como <strong>{email}</strong>. Tus peleones están en tu cuenta: entra con este
          correo en otro celular o computador y los tendrás allí.
        </p>
        <div className="fila">
          <Link to="/mis-peleones" className="boton principal">
            Mis peleones
          </Link>
          <Boton onClick={() => salir.mutate()} disabled={salir.isPending}>
            Cerrar sesión
          </Boton>
        </div>
        <Fallo error={salir.error} />
      </Tarjeta>
      <CambiarClave titulo="Cambiar contraseña" />
    </>
  );
}

function Fuera() {
  const [params, setParams] = useSearchParams();
  const modo = modoDesdeUrl(params.get('modo'));
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const cambiado = useRef(false);
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const adopcion = useAdopcion();
  const navigate = useNavigate();
  const alEntrar = useAlEntrar();

  const acceder = useMutation({
    mutationFn: () => api.login(email, clave, adopcion.adoptar),
    onSuccess: async (me) => {
      await alEntrar(me);
      await navigate('/');
    },
  });
  const pedirEnlace = useMutation({ mutationFn: () => api.loginLink(email) });
  // La cuenta no existe hasta abrir el enlace del correo: aqui solo se pide.
  const pedirCuenta = useMutation({
    mutationFn: (correo: string) => api.register(correo, clave),
  });

  // Al cambiar de modo el boton pulsado desaparece: el foco va al titulo del
  // formulario nuevo, y no se pierde en <body>.
  useEffect(() => {
    if (cambiado.current) tituloRef.current?.focus();
  }, [modo]);

  const cambiarA = (otro: Modo): void => {
    cambiado.current = true;
    setParams(otro === 'entrar' ? {} : { modo: otro }, { replace: true });
    acceder.reset();
    pedirEnlace.reset();
    pedirCuenta.reset();
  };

  const enviar = (e: FormEvent): void => {
    e.preventDefault();
    if (modo === 'enlace') pedirEnlace.mutate();
    else if (modo === 'crear') pedirCuenta.mutate(email.trim());
    else if (adopcion.lista()) acceder.mutate();
  };

  const titulo = { entrar: 'Entrar', crear: 'Crear cuenta', enlace: 'Entrar sin contraseña' }[modo];
  const error = acceder.error ?? pedirEnlace.error ?? pedirCuenta.error;
  const pendiente = acceder.isPending || pedirEnlace.isPending || pedirCuenta.isPending;
  const describe = (ayuda?: string): string | undefined =>
    [ayuda, error ? 'cuenta-error' : undefined].filter(Boolean).join(' ') || undefined;

  return (
    <Tarjeta>
      <form className="formulario-cuenta" onSubmit={enviar}>
        <h2 ref={tituloRef} tabIndex={-1}>
          {titulo}
        </h2>
        {modo === 'entrar' && <ElegirAdopcion adopcion={adopcion} />}
        {modo === 'crear' && (
          <p className="apagado">
            Los peleones de este navegador pasan a tu cuenta. Tu correo solo se usa para mandarte
            enlaces de acceso cuando los pidas. Lo demás, en{' '}
            <Link to="/legal">Condiciones y privacidad</Link>.
          </p>
        )}
        {modo === 'enlace' && (
          <p className="apagado">Te mandamos un enlace al correo. Vale 30 minutos y una vez.</p>
        )}
        <label htmlFor="cuenta-correo">Correo</label>
        <input
          id="cuenta-correo"
          type="email"
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-describedby={describe()}
          aria-invalid={error !== null}
          required
        />
        {modo !== 'enlace' && (
          <>
            <label htmlFor="cuenta-clave">Contraseña</label>
            <input
              id="cuenta-clave"
              type="password"
              autoComplete={modo === 'crear' ? 'new-password' : 'current-password'}
              minLength={modo === 'crear' ? PASSWORD_MIN : undefined}
              maxLength={PASSWORD_MAX}
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              aria-describedby={describe(modo === 'crear' ? 'cuenta-clave-ayuda' : undefined)}
              aria-invalid={acceder.error !== null || pedirCuenta.error !== null}
              required
            />
            {modo === 'crear' && (
              <p id="cuenta-clave-ayuda" className="ayuda apagado">
                {ayudaClave}
              </p>
            )}
          </>
        )}
        <Fallo id="cuenta-error" error={error} />
        {/* Montado siempre: los lectores de pantalla no leen bien una region que nace con texto. */}
        <p role="status" className="ayuda">
          {pedirEnlace.isSuccess
            ? 'Si ese correo tiene cuenta, te llegará un enlace. Mira también en spam.'
            : pedirCuenta.isSuccess
              ? `Te hemos mandado un correo a ${pedirCuenta.variables ?? email}. Abre su enlace en este navegador para crear la cuenta (vale 30 minutos). Mira también en spam.`
              : ''}
        </p>
        <div className="fila">
          <Boton tipo="principal" type="submit" disabled={pendiente}>
            {modo === 'entrar'
              ? titulo
              : modo === 'crear'
                ? pedirCuenta.isSuccess
                  ? 'Mandar otro correo'
                  : titulo
                : pedirEnlace.isSuccess
                  ? 'Mandar otro enlace'
                  : 'Mandarme el enlace'}
          </Boton>
        </div>
      </form>
      <ul className="cuenta-otros">
        {modo !== 'entrar' && (
          <li>
            <button type="button" className="boton-texto" onClick={() => cambiarA('entrar')}>
              Ya tengo cuenta: entrar
            </button>
          </li>
        )}
        {modo !== 'crear' && (
          <li>
            <button type="button" className="boton-texto" onClick={() => cambiarA('crear')}>
              No tengo cuenta: crearla
            </button>
          </li>
        )}
        {modo !== 'enlace' && (
          <li>
            <button type="button" className="boton-texto" onClick={() => cambiarA('enlace')}>
              ¿Sin contraseña? Te mandamos un enlace
            </button>
          </li>
        )}
      </ul>
    </Tarjeta>
  );
}

export function CuentaPage() {
  const { cuenta, sabido } = useCuenta();
  return (
    <Pagina
      cabecera={{
        titulo: 'Tu cuenta',
        bajada: 'Opcional: sirve para jugar con tus peleones en otro celular o computador.',
      }}
    >
      {!sabido ? (
        <p className="apagado">Comprobando…</p>
      ) : cuenta === null ? (
        <Fuera />
      ) : (
        <Dentro email={cuenta.email} />
      )}
    </Pagina>
  );
}
