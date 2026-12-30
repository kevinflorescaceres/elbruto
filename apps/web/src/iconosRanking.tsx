/**
 * El emblema de cada ranking historico en su solapa: los mismos motivos de los marcos de
 * `MarcoJefe.tsx`, a trazo. El nombre va siempre al lado.
 */
import type { ReactNode } from 'react';

function Emblema({ children }: { children: ReactNode }) {
  return (
    <svg
      className="emblema"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/** Centro y giro de las hojas de la rama izquierda, de arriba abajo. */
const HOJAS = [
  [6.2, 3.9, 28],
  [3.6, 9, 2],
  [4.2, 14.6, -26],
  [8, 19, -56],
];
const RAMA = HOJAS.map(([x, y, giro]) => (
  <ellipse
    key={y}
    rx="1.9"
    ry="3.1"
    transform={`translate(${x} ${y}) rotate(${giro})`}
    fill="currentColor"
    stroke="none"
  />
));

export const EmblemaLaurel = () => (
  <Emblema>
    {RAMA}
    <g transform="matrix(-1 0 0 1 24 0)">{RAMA}</g>
  </Emblema>
);

export const EmblemaFacones = () => (
  <Emblema>
    <path d="M3 3 16 16M21 3 8 16" strokeWidth="3" />
    <path d="M18.5 13.5 13.5 18.500M5.5 13.5 10.5 18.500M17 17 21 21M7 17 3 21" />
  </Emblema>
);

export const EmblemaEscudo = () => (
  <Emblema>
    <path d="M12 2.500C14.5 4 17 4.5 20.5 4.500V11.500C20.5 16.5 17 19.5 12 21.5 7 19.5 3.5 16.5 3.5 11.500V4.500C7 4.5 9.5 4 12 2.500Z" />
    <path
      d="M12 7V16.500C9.5 15.3 8 13.5 8 11V8C9.5 8 10.8 7.7 12 7Z"
      fill="currentColor"
      stroke="none"
    />
  </Emblema>
);

export const EmblemaEscalera = () => (
  <Emblema>
    <path d="M3 21V16H9V10.500H15V5H21V21Z" />
    <path d="M15 5H21V21H15Z" fill="currentColor" />
  </Emblema>
);
