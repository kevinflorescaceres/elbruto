/** El premio del torneo: la copa que se lleva quien gana la final, hasta la final siguiente. */

const TIENE = 'Tiene la copa del torneo';

/** Con «Copa del torneo» al lado. `compacta`: solo el dibujo. */
export function Copa({ compacta = false }: { compacta?: boolean }) {
  return (
    <span className="copa" title={compacta ? TIENE : undefined}>
      <DibujoCopa />
      {!compacta && <span aria-hidden="true">Copa del torneo</span>}
      <span className="solo-lector">{TIENE}</span>
    </span>
  );
}

const ASAS = 'M5 4.4H2.2c0 3.4 1.2 5.4 4 6M15 4.4h2.8c0 3.4-1.2 5.4-4 6';

/** Dos asas y peana, con una mella en el borde: la silueta no se confunde con la cinta. */
export function DibujoCopa() {
  return (
    <svg className="copa-dibujo" viewBox="0 0 20 20" aria-hidden="true">
      {/* Dos trazos, tinta y oro encima: solo en tinta, sobre la madera no se veian. */}
      <path className="copa-asas" d={ASAS} />
      <path className="copa-asas en-oro" d={ASAS} />
      <path className="copa-pie" d="M8.7 12h2.6v3.4H8.7Z" />
      <path
        className="copa-vaso"
        d="M4.4 1.8h6.2l1 2.2 1-2.2h3v4.6c0 4.3-2.2 6.6-5.6 6.6S4.4 10.7 4.4 6.4Z"
      />
      <path className="copa-peana" d="M5 15.2h10v3.4H5Z" />
    </svg>
  );
}
