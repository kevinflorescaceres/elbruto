/**
 * El marco del combate: marcador, hueco del lienzo, pie y controles. Sin Pixi a
 * proposito: lo pinta tambien la pagina mientras baja el reproductor, y asi la
 * espera ocupa lo mismo que el combate. Antes era una linea de texto, y al
 * llegar el reproductor todo lo de debajo daba un salto.
 */
import {
  createContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type ReactNode,
  type Ref,
  type SetStateAction,
} from 'react';
import type { Pie } from './fightScene.js';
import {
  IconoAlFinal,
  IconoOtraVez,
  IconoPausa,
  IconoResultado,
  IconoSeguir,
  IconoTexto,
} from './iconos.js';
import { CabezaRetrato } from './art/Fighter.js';
import { MedallaNivel } from './MedallaNivel.js';
import type { Peleon } from './combate.js';

/** Un telefono tumbado. La misma consulta que `.aparato` en styles.css. */
const APAISADO = '(orientation: landscape) and (max-height: 30rem)';

const menosMovimiento = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Marcador en HTML, no dentro del lienzo. En pantalla estrecha el lienzo se
 * recorta por los lados y se llevaba por delante las chapas de los nombres;
 * aqui el marcador mide siempre lo que mide la ventana, y el nombre sale con
 * la tipografia de verdad en vez de con texto rasterizado por Pixi.
 */
function Vida({
  nombre,
  nivel,
  lado,
  barra,
}: {
  nombre: string;
  nivel?: number | undefined;
  lado: 'izq' | 'der';
  barra?: Ref<HTMLDivElement> | undefined;
}) {
  return (
    <div className={`vida vida-${lado}`}>
      <div className="vida-fila">
        <div className="vida-cubeta">
          <div className="vida-relleno" ref={barra} />
        </div>
      </div>
      <div className="vida-rotulo">
        <span className="vida-nombre" style={{ '--letras': nombre.length } as CSSProperties}>
          {nombre}
        </span>
        {nivel !== undefined && <MedallaNivel nivel={nivel} />}
      </div>
    </div>
  );
}

/**
 * La barra del 2v2: con dos por lado, el nombre solo no basta para saber de
 * quien es cada una de un vistazo. La cabeza, a tres cuartos como pelea, asoma
 * por el extremo de fuera, mirando hacia dentro, como en el lienzo.
 */
function VidaConCabeza({
  peleon,
  lado,
  barra,
}: {
  peleon: Peleon;
  lado: 'izq' | 'der';
  barra?: Ref<HTMLDivElement> | undefined;
}) {
  return (
    <div className={`vida vida-${lado} vida-con-cabeza`}>
      <div className="vida-fila">
        <span className="vida-cabeza">
          <CabezaRetrato
            appearance={peleon.appearance}
            slug={peleon.slug}
            espejo={lado === 'der'}
            size={54}
          />
        </span>
        <div className="vida-cubeta">
          <div className="vida-relleno" ref={barra} />
        </div>
      </div>
      <span className="vida-nombre">{peleon.name}</span>
    </div>
  );
}

function Marcador({
  peleones,
  barra,
}: {
  peleones: readonly Peleon[];
  barra?: ((id: string) => Ref<HTMLDivElement>) | undefined;
}) {
  const de = (side: 'A' | 'B') => peleones.filter((p) => p.side === side);
  const [a, b] = [de('A'), de('B')];
  if (a.length <= 1 && b.length <= 1) {
    return (
      <div className="marcador">
        <Vida
          nivel={a[0]?.level}
          nombre={a[0]?.name ?? ''}
          lado="izq"
          barra={a[0] && barra?.(a[0].id)}
        />
        <Vida
          nivel={b[0]?.level}
          nombre={b[0]?.name ?? ''}
          lado="der"
          barra={b[0] && barra?.(b[0].id)}
        />
      </div>
    );
  }
  return (
    <div className="marcador marcador-equipos">
      {(
        [
          ['izq', a],
          ['der', b],
        ] as const
      ).map(([lado, equipo]) => (
        <div key={lado} className={`marcador-equipo marcador-equipo-${lado}`}>
          {equipo.map((p) => (
            <VidaConCabeza key={p.id} peleon={p} lado={lado} barra={barra?.(p.id)} />
          ))}
        </div>
      ))}
    </div>
  );
}

export interface Controles {
  reproduciendo: boolean;
  /** Si ya se puso en marcha: con menos movimiento espera a que se pulse. */
  empezado: boolean;
  velocidad: number;
  /** Ya llego al final alguna vez: el hilo no le adelanta nada. */
  vista: boolean;
  /** Lo que dura la pelea, en segundos a ×1. */
  duracion: number;
  /** Lleva la pelea a ese segundo; mientras se arrastra, espera ahi. */
  buscar: (segundo: number) => void;
  /** Se suelta el hilo: sigue si iba andando. */
  soltar: () => void;
  pausa: () => void;
  acelerar: () => void;
  alFinal: () => void;
  otraVez: () => void;
  /** El turno que se ve ahora (`Turno.n`), o -1 si aun no empieza ninguno. */
  turno: number;
  /** Lleva la pelea al principio de ese turno. */
  irATurno: (n: number) => void;
}

/** Lo que necesita el combate en texto (`FightLog`) para ir con la pelea. Nulo, si no hay escena. */
export const Sincronia = createContext<{
  turno: number;
  irATurno: (n: number) => void;
  abierto: boolean;
} | null>(null);

/** Si el texto esta abierto. Lo guarda la pagina: el marco se monta otra vez al llegar la escena. */
export type Lectura = [boolean, Dispatch<SetStateAction<boolean>>];

/** Lo que salta cada flecha del teclado sobre el hilo, en segundos. */
const SALTO = 5;

/** Mueve el hilo, sin pasar por React. */
export function pintarHilo(hilo: HTMLInputElement | null, segundo: number, duracion: number): void {
  if (hilo === null || duracion <= 0) return;
  // Antes que el valor: el campo lo recorta a su maximo.
  if (hilo.max !== String(duracion)) hilo.max = String(duracion);
  hilo.value = String(segundo);
  hilo.style.setProperty('--avance', String(segundo / duracion));
  const dicho = `${Math.floor(segundo)} de ${Math.ceil(duracion)} segundos`;
  if (hilo.getAttribute('aria-valuetext') !== dicho) hilo.setAttribute('aria-valuetext', dicho);
}

/** En cuantos pasos recorre el hilo la pelea entera: algo menos de un pixel cada uno en un movil. */
const PASOS = 500;

/**
 * Lo mismo con la pelea en marcha. El navegador recalcula estilo y sitio cada vez que se mueve, y
 * hacerlo en cada fotograma costaba tanto como media escena: solo cuando el paso se nota.
 */
export function avanzarHilo(
  hilo: HTMLInputElement | null,
  segundo: number,
  duracion: number,
): void {
  if (hilo === null) return;
  const falta = Math.abs(segundo - hilo.valueAsNumber);
  if (falta * PASOS >= duracion || segundo === duracion) pintarHilo(hilo, segundo, duracion);
}

/**
 * El hilo de avance: dice cuanto falta y se arrastra para volver a un golpe. Va en la costura
 * entre el lienzo y la barra, sin gastar otro boton, que en 320 px no cabe.
 *
 * Cuanto falta delata como acaba (con poca vida y media linea por delante, remonta), asi que la
 * primera vez, en marcha, se esconde: sale al pausar, o al ir a el con el raton o el teclado.
 */
function Hilo({
  controles: c,
  hilo,
}: {
  controles: Controles | undefined;
  hilo: Ref<HTMLInputElement> | undefined;
}) {
  const buscar = (campo: HTMLInputElement, segundo: number): void => {
    if (c === undefined) return;
    const punto = Math.min(c.duracion, Math.max(0, segundo));
    pintarHilo(campo, punto, c.duracion);
    c.buscar(punto);
  };
  return (
    <div className={c?.reproduciendo === true && !c.vista ? 'hilo hilo-escondido' : 'hilo'}>
      <input
        ref={hilo}
        type="range"
        aria-label="Avance de la pelea"
        min={0}
        max={c?.duracion ?? 1}
        step="any"
        defaultValue={0}
        disabled={c === undefined}
        onChange={(e) => buscar(e.currentTarget, e.currentTarget.valueAsNumber)}
        onKeyDown={(e) => {
          const paso = { ArrowLeft: -SALTO, ArrowDown: -SALTO, ArrowRight: SALTO, ArrowUp: SALTO }[
            e.key
          ];
          if (paso === undefined) return;
          e.preventDefault();
          buscar(e.currentTarget, e.currentTarget.valueAsNumber + paso);
        }}
        onKeyUp={c?.soltar}
        onPointerUp={c?.soltar}
        onPointerCancel={c?.soltar}
        onBlur={c?.soltar}
      />
    </div>
  );
}

export function EscenaCombate({
  peleones,
  pie,
  narracion,
  controles,
  barras,
  lienzo,
  hilo,
  aviso,
  sinEscena = false,
  terminado = false,
  texto,
  lectura,
  resultado,
}: {
  /**
   * Reabrir el modal del final, en la barra junto a «Ver otra vez»: alli no
   * empuja nada ni queda suelto bajo el aparato.
   */
  resultado?: { abrir: () => void; boton: Ref<HTMLButtonElement> };
  /** En 1v1, uno por lado; en 2v2, dos, y el marcador lleva sus cabezas. */
  peleones: readonly Peleon[];
  /** Lo que se dice mientras se monta la escena. */
  pie: string;
  /** El combate contado entero; sin el, se lee `pie`. */
  narracion?: Pie | null;
  /** Sin controles, los botones salen apagados: la escena aun no esta. */
  controles?: Controles;
  /** El relleno de la barra de cada peleon, por su id en el log. */
  barras?: (id: string) => Ref<HTMLDivElement>;
  lienzo?: Ref<HTMLDivElement>;
  /** El hilo de avance, que mueve el reproductor (`pintarHilo`). */
  hilo?: Ref<HTMLInputElement>;
  aviso?: ReactNode;
  /**
   * No hay nada que ver (`SinEscena`): sin lienzo, barras de vida ni controles, que se quedarian
   * llenas y apagados para siempre. El texto es el combate y se abre solo.
   */
  sinEscena?: boolean;
  /** Acabado: en la barra solo queda volver a verlo. */
  terminado?: boolean;
  /** El combate contado en texto, que la barra despliega bajo ella. */
  texto?: ReactNode;
  lectura?: Lectura;
}) {
  const c = controles;
  const apagado = c === undefined;
  // Tambien mientras carga: asi el boton no cambia de ancho al llegar la escena.
  const porEmpezar = c === undefined ? menosMovimiento() : !c.empezado;
  const propia = useState(sinEscena);
  const [leyendo, setLeyendo] = lectura ?? propia;
  const cajaTexto = useRef<HTMLDivElement>(null);
  /** Al abrirlo, que se vea: debajo de la escena, y sin moverla mas de lo justo. */
  const abrirTexto = (): void => {
    setLeyendo(!leyendo);
    if (leyendo || sinEscena) return;
    requestAnimationFrame(() =>
      cajaTexto.current?.scrollIntoView({
        block: 'nearest',
        behavior: menosMovimiento() ? 'auto' : 'smooth',
      }),
    );
  };
  const escena = useRef<HTMLDivElement>(null);
  const botonPausa = useRef<HTMLButtonElement>(null);
  // "Ver otra vez" se va de la barra al pulsarlo, y con el el foco. Ademas, al
  // acabar la pagina bajo hasta la tarjeta del final y el lienzo quedo arriba,
  // fuera de la vista (y sin dibujarse). Esto marca que hay que volver a el.
  const volviendo = useRef(false);
  useEffect(() => {
    if (terminado || !volviendo.current) return;
    volviendo.current = false;
    escena.current?.scrollIntoView({
      block: 'nearest',
      behavior: menosMovimiento() ? 'auto' : 'smooth',
    });
    botonPausa.current?.focus({ preventScroll: true });
  }, [terminado]);
  /*
   * Con el telefono tumbado, el aparato cabe justo en la pantalla (`APAISADO`, styles.css): se
   * encuadra al llegar y al girar, y la cabecera de la pagina queda justo encima.
   */
  useEffect(() => {
    const tumbado = window.matchMedia(APAISADO);
    const encuadrar = (): void => {
      const aparato = escena.current;
      if (!tumbado.matches || aparato === null) return;
      // Quien esta mas abajo, leyendo el combate en texto, se queda donde iba.
      if (aparato.getBoundingClientRect().bottom < window.innerHeight / 2) return;
      aparato.scrollIntoView({ block: 'start', behavior: 'instant' });
    };
    // Tras los efectos de la pagina, que al llegar pone el foco y la sube arriba del todo.
    const turno = requestAnimationFrame(encuadrar);
    tumbado.addEventListener('change', encuadrar);
    return () => {
      cancelAnimationFrame(turno);
      tumbado.removeEventListener('change', encuadrar);
    };
  }, []);
  /*
   * El texto es otra forma de ver el mismo combate, no un apendice: va en la
   * barra, en los dos estados y siempre activo (no depende de que el lienzo haya
   * cargado). Antes era un desplegable al fondo de la pagina, detras de la
   * tarjeta del final y del formulario para crear peleon.
   */
  const botonTexto =
    texto === undefined ? null : (
      <button aria-expanded={leyendo} aria-controls="combate-texto" onClick={abrirTexto}>
        <IconoTexto /> En texto
      </button>
    );
  const botonResultado = resultado !== undefined && (
    <button ref={resultado.boton} onClick={resultado.abrir}>
      <IconoResultado /> Resultado
    </button>
  );
  const clase = [
    'aparato',
    peleones.length <= 2 && 'escena-1v1',
    sinEscena && 'sin-escena',
    leyendo && !sinEscena && !terminado && 'leyendo',
  ].filter(Boolean);
  return (
    <div>
      {/* Marcador, lienzo y barra: lo que se encuadra al volver a verlo. */}
      <div ref={escena} className={clase.join(' ')}>
        <Marcador peleones={peleones} barra={barras} />

        {/* Tocarla la pausa. Con el teclado, el espacio (FightPlayer.tsx) o el boton. */}
        {!sinEscena && (
          <div
            ref={lienzo}
            className={terminado || apagado ? 'lienzo-combate' : 'lienzo-combate se-pausa'}
            onClick={terminado ? undefined : c?.pausa}
          />
        )}

        {!sinEscena && apagado && (
          <p className="combate-pie" aria-hidden="true">
            <span className="frase">{pie}</span>
          </p>
        )}

        <div className="combate-mando">
          {!sinEscena && <Hilo controles={c} hilo={hilo} />}
          {/*
           * La barra del reproductor va pegada al lienzo, como el marcador por arriba:
           * los tres son el mismo aparato. Antes eran botones de papel bajo el pie, con
           * la misma pinta que las acciones del juego, y "Repetir" se leia como
           * revancha. Al acabar se queda con el mismo alto y solo "Ver otra vez": si se
           * quitara, todo lo de debajo subiria de golpe, y volveria a bajar al pulsarlo.
           */}
          <div className="reproductor" role="group" aria-label="Controles del combate">
            {sinEscena ? (
              botonResultado
            ) : terminado && c !== undefined ? (
              <>
                <button
                  onClick={() => {
                    volviendo.current = true;
                    c.otraVez();
                  }}
                >
                  <IconoOtraVez /> Ver otra vez
                </button>
                {botonResultado}
              </>
            ) : (
              <>
                <button ref={botonPausa} disabled={apagado} onClick={c?.pausa}>
                  {porEmpezar ? (
                    <>
                      <IconoSeguir /> Ver la pelea
                    </>
                  ) : c === undefined || c.reproduciendo ? (
                    <>
                      <IconoPausa /> Pausa
                    </>
                  ) : (
                    <>
                      <IconoSeguir /> Seguir
                    </>
                  )}
                </button>
                {/* "×2" se lee "por dos": dicho asi, el lector de pantalla no deletrea la equis. */}
                <button
                  disabled={apagado}
                  onClick={c?.acelerar}
                  aria-label={`Velocidad por ${c?.velocidad ?? 1}, cambiar`}
                  title="Cambiar la velocidad"
                >
                  <span className="velocidad-letra">Velocidad</span>×{c?.velocidad ?? 1}
                </button>
                <button disabled={apagado} onClick={c?.alFinal}>
                  Ir al final <IconoAlFinal />
                </button>
              </>
            )}
            {botonTexto}
          </div>
        </div>
      </div>

      {/* Antes del texto: si el lienzo no carga, el aviso dice que esta justo debajo. */}
      {aviso}

      {texto !== undefined && (
        <div ref={cajaTexto} id="combate-texto" className="combate-texto" hidden={!leyendo}>
          <Sincronia
            value={
              c === undefined ? null : { turno: c.turno, irATurno: c.irATurno, abierto: leyendo }
            }
          >
            {texto}
          </Sincronia>
        </div>
      )}

      {/*
       * Se anuncia sola mientras pasa: la narracion es el combate para quien no lo
       * ve. Cada frase es un nodo con su clave, asi que dentro de una accion solo
       * se lee lo que se anade, y vaciarla al cambiar de accion no se anuncia.
       */}
      <p className="solo-lector" aria-live="polite" aria-relevant="additions">
        {narracion != null && narracion.narracion.length > 0 ? (
          narracion.narracion.map((frase, i) => (
            <span key={`${narracion.accion}-${i}`}>{frase} </span>
          ))
        ) : (
          <span key={`espera-${pie}`}>{pie}</span>
        )}
      </p>
    </div>
  );
}
