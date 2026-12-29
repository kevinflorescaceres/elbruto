/**
 * Iconos del reproductor y de la barra, dibujados a mano en un mismo trazo. Solo
 * ayudan a leer que tipo de boton es: la etiqueta va siempre al lado, asi que son
 * decorativos para el lector de pantalla.
 */
import type { ReactNode } from 'react';

function Icono({ children }: { children: ReactNode }) {
  return (
    <svg
      className="icono"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
    >
      {children}
    </svg>
  );
}

export const IconoLupa = () => (
  <Icono>
    <path
      d="M10.2 10.2 14 14M11.5 6.75a4.75 4.75 0 1 1-9.5 0 4.75 4.75 0 0 1 9.5 0Z"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </Icono>
);

export const IconoPausa = () => (
  <Icono>
    <rect x="3.5" y="2.5" width="3" height="11" rx="0.5" />
    <rect x="9.5" y="2.5" width="3" height="11" rx="0.5" />
  </Icono>
);

export const IconoSeguir = () => (
  <Icono>
    <path d="M4.5 2.6v10.8a.5.5 0 0 0 .77.42l8.2-5.4a.5.5 0 0 0 0-.84l-8.2-5.4a.5.5 0 0 0-.77.42Z" />
  </Icono>
);

export const IconoAlFinal = () => (
  <Icono>
    <path d="M2.5 3.1v9.8a.5.5 0 0 0 .78.41L10 8.41a.5.5 0 0 0 0-.82L3.28 2.69a.5.5 0 0 0-.78.41Z" />
    <rect x="11" y="2.5" width="2.5" height="11" rx="0.5" />
  </Icono>
);

/** Flecha que vuelve: volver a ver. No es la de recargar (gira al otro lado). */
export const IconoOtraVez = () => (
  <Icono>
    <path
      d="M3.2 8a4.8 4.8 0 1 0 1.5-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <path d="M2.2 1.9v4.3h4.3Z" />
  </Icono>
);

/** Hacia abajo: hay mas, plegado. Quien lo use lo gira al abrir. */
export const IconoDesplegar = () => (
  <Icono>
    <path
      d="M3.5 6l4.5 4.5L12.5 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Icono>
);

/** Bocadillo de tebeo con su rabo: opinar sobre el juego. */
export const IconoBocadillo = () => (
  <Icono>
    <path d="M2.5 2.5h11a1 1 0 0 1 1 1v6.4a1 1 0 0 1-1 1H7.2l-3.4 2.9a.4.4 0 0 1-.66-.3v-2.6H2.5a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1Z" />
  </Icono>
);

/** Tres tablas: el menu de la barra en el movil. */
export const IconoMenu = () => (
  <Icono>
    <rect x="1.5" y="3" width="13" height="2" rx="0.6" />
    <rect x="1.5" y="7" width="13" height="2" rx="0.6" />
    <rect x="1.5" y="11" width="13" height="2" rx="0.6" />
  </Icono>
);

/** Una equis de dos tablas: cerrar el menu de la barra. */
export const IconoMenuAbierto = () => (
  <Icono>
    <rect x="1.5" y="7" width="13" height="2" rx="0.6" transform="rotate(45 8 8)" />
    <rect x="1.5" y="7" width="13" height="2" rx="0.6" transform="rotate(-45 8 8)" />
  </Icono>
);

/** Renglones de texto: el combate contado, para leerlo. */
export const IconoTexto = () => (
  <Icono>
    <rect x="2.5" y="3" width="11" height="1.9" rx="0.6" />
    <rect x="2.5" y="7" width="11" height="1.9" rx="0.6" />
    <rect x="2.5" y="11" width="7" height="1.9" rx="0.6" />
  </Icono>
);

/** Dos eslabones: el enlace del combate, para compartirlo. */
export const IconoEnlace = () => (
  <Icono>
    <path
      d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.4-2.4a2.6 2.6 0 0 0-3.7-3.7l-.9.9M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.1 9.2a2.6 2.6 0 0 0 3.7 3.7l.9-.9"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </Icono>
);

/** Una medalla con su cinta: el resultado del combate. */
export const IconoResultado = () => (
  <Icono>
    <path d="M4.2 1.5h2.6l1.2 3.2 1.2-3.2h2.6L9.9 6.3H6.1Z" />
    <circle cx="8" cy="10.3" r="4.2" />
  </Icono>
);
