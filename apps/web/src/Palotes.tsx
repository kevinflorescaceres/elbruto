/**
 * Cuentas a palotes, de cinco en cinco con la raya cruzada, como en la pared de la
 * taberna. Aparte de `RachasFicha` para que la portada no cargue la ficha.
 */
export type Metal = 'bronce' | 'plata' | 'oro';

/** Mas de esto y la pared se llena: se pintan estos y el numero dice el resto. */
const TOPE_PALOTES = 30;

/** Un pulso de mano para cada palote: que no salgan de regla. Fijo, no al azar. */
const PULSO = [-4, 3, -1, 5, -3, 2, -5, 1, 4, -2];

function Grupo({
  desde,
  llenos,
  total,
  metal,
}: {
  desde: number;
  llenos: number;
  total: number;
  metal?: ((n: number) => Metal | undefined) | undefined;
}) {
  const n = Math.min(5, total - desde);
  return (
    <svg
      className="palotes-grupo"
      // El ancho, el de los palotes que lleva: el alto lo pone el CSS.
      viewBox={`-4 0 ${n === 5 ? 30 : 6 * n + 2} 24`}
      aria-hidden
    >
      {Array.from({ length: n }, (_, j) => {
        const i = desde + j;
        const clase = i < llenos ? 'palote' : 'palote palote-falta';
        const estilo = { '--i': i } as React.CSSProperties;
        const m = i < llenos ? metal?.(i + 1) : undefined;
        // El quinto cruza los cuatro de antes.
        if (j === 4)
          return (
            <path
              key={j}
              className={clase}
              style={estilo}
              data-metal={m}
              pathLength={1}
              d="M -2 18 L 22 5"
            />
          );
        const x = j * 6;
        const g = PULSO[i % PULSO.length] ?? 0;
        return (
          <path
            key={j}
            className={clase}
            style={estilo}
            data-metal={m}
            pathLength={1}
            d={`M ${x} 3 L ${x + g / 4} 21`}
          />
        );
      })}
    </svg>
  );
}

/** `llenos` palotes de tinta (u oro) y, hasta `hasta`, los que faltan en sombra. */
export function Palotes({
  llenos,
  hasta = llenos,
  metal,
}: {
  llenos: number;
  hasta?: number;
  /** El metal del palote n (desde 1): la racha cambia de color al pasar cada escalon. */
  metal?: (n: number) => Metal | undefined;
}) {
  const total = Math.min(TOPE_PALOTES, Math.max(llenos, hasta));
  const grupos = [];
  for (let desde = 0; desde < total; desde += 5)
    grupos.push(
      <Grupo
        key={desde}
        desde={desde}
        llenos={Math.min(llenos, total)}
        total={total}
        metal={metal}
      />,
    );
  return <span className="palotes">{grupos}</span>;
}
