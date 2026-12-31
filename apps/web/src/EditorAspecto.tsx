/**
 * El editor de aspecto, en un modal: el peleon grande y, por solapas, muestras de el mismo con
 * cada opcion puesta. Lo abren el formulario de crear y, una sola vez, su dueno desde la ficha
 * (`CambiarAspecto.tsx`). Se monta al abrirlo y se quita al cerrarlo: son muchos dibujos.
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Modal, useCerrarModal } from './Modal.js';
import { Boton } from './ui.js';
import { Fighter } from './art/Fighter.js';
import {
  alAzar,
  alAzarUno,
  type Aspecto,
  BOCA_MELLADA,
  type CampoAspecto,
  GRUPOS_ASPECTO,
  marcada,
  nombrePuesto,
  opcionesDe,
  seVenIguales,
} from './art/opciones.js';
import { type Expresion, lookDeFrente, PALETA } from './art/parts.js';
import { REST } from './art/poses.js';
import { figuraDe } from './art/svg.js';

/** De cerca, lo que de cuerpo entero no se distingue. */
const CAJAS = {
  cuerpo: '-58 -128 116 136',
  busto: '-34 -131 68 68',
  cara: '-27 -119 54 54',
} as const;

const ENCUADRE: Partial<Record<CampoAspecto, keyof typeof CAJAS>> = {
  body: 'cuerpo',
  outfit: 'cuerpo',
  hair: 'busto',
};

const COLORES: Partial<Record<CampoAspecto, readonly string[]>> = {
  skinColor: PALETA.piel,
  hairColor: PALETA.pelo,
  clothColor: PALETA.ropa,
  clothColor2: PALETA.ropa,
};

const SEXOS = [
  { valor: 'male', nombre: 'Hombre' },
  { valor: 'female', nombre: 'Mujer' },
] as const;

function Muestra({
  aspecto,
  slug,
  caja,
  gesto = 'neutral',
}: {
  aspecto: Aspecto;
  slug: string;
  caja: keyof typeof CAJAS;
  gesto?: Expresion;
}) {
  // Rutas y colores nuestros: ningun texto del jugador.
  const dibujo = useMemo(
    () => ({ __html: figuraDe(lookDeFrente(aspecto, slug), REST, undefined, gesto) }),
    [aspecto, slug, gesto],
  );
  return <svg viewBox={CAJAS[caja]} aria-hidden="true" dangerouslySetInnerHTML={dibujo} />;
}

/** Una opcion: un radio de verdad, con el dibujo o el color encima. */
function Casilla({
  grupo,
  nombre,
  puesta,
  alElegir,
  color,
  children,
}: {
  grupo: string;
  nombre: string;
  puesta: boolean;
  alElegir: () => void;
  color?: string | undefined;
  children?: ReactNode;
}) {
  return (
    <label className={color === undefined ? 'aspecto-muestra' : 'aspecto-color'}>
      <input type="radio" name={grupo} checked={puesta} onChange={alElegir} aria-label={nombre} />
      {color === undefined ? children : <span style={{ backgroundColor: color }} />}
      {/* La marca dice cual esta elegida sin depender del borde. */}
      <span className="aspecto-marca" aria-hidden="true">
        ✓
      </span>
    </label>
  );
}

/** Una fila de opciones: que es, cual lleva puesta y, si se sortea, su propio «Al azar». */
function Rasgo({
  titulo,
  puesto,
  sortear,
  children,
}: {
  titulo: string;
  puesto: string;
  sortear?: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="aspecto-rasgo">
      <div className="aspecto-rasgo-cabecera">
        <p>
          <strong id={id}>{titulo}</strong> <span className="aspecto-puesto">{puesto}</span>
        </p>
        {sortear !== undefined && (
          <button
            type="button"
            className="boton-texto"
            aria-label={`${titulo} al azar`}
            onClick={sortear}
          >
            Al azar
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

/**
 * Cierra el modal (tiene que ir dentro de el) y, ya cerrado, guarda: repintar la pagina con el
 * aspecto nuevo mientras se iba se comia la animacion en un movil.
 */
function BotonListo({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  const cerrar = useCerrarModal();
  return (
    <Boton tipo="principal" onClick={() => cerrar(onClick)}>
      {children}
    </Boton>
  );
}

/** Lo que hace el peleon al cambiarle algo: un bote; y al sortearlo entero, media vuelta. */
const BOTE: Keyframe[] = [
  { transform: 'scale(1.06, 0.93)' },
  { transform: 'scale(0.97, 1.04)', offset: 0.45 },
  { transform: 'none' },
];
const VUELTA: Keyframe[] = [
  { transform: 'scale(0.05, 1.05)' },
  { transform: 'scale(1.08, 0.94)', offset: 0.6 },
  { transform: 'none' },
];

/** Un segundo toque seguido en «Guardar» no puede confirmar ni cerrar la pregunta por el velo. */
const ESPERA_CONFIRMAR = 500;

/**
 * La pregunta antes de gastar el unico cambio, en su propia ventana sobre el editor: el peleon
 * solo, en grande y bajo el foco, que es lo que se esta decidiendo.
 */
function Confirmar({
  nombre,
  slug,
  aspecto,
  abierto,
  guardando,
  error,
  guardar,
  alCerrar,
}: {
  nombre: string;
  slug: string;
  aspecto: Aspecto;
  abierto: boolean;
  guardando: boolean;
  error: string | null;
  guardar: () => void;
  alCerrar: () => void;
}) {
  const [reciente, setReciente] = useState(true);
  // «Seguir cambiando» vale desde el primer momento: no pasa por `retenido`.
  const [seguir, setSeguir] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReciente(false), ESPERA_CONFIRMAR);
    return () => clearTimeout(t);
  }, []);
  return (
    <Modal
      abierto={abierto && !seguir}
      alCerrar={alCerrar}
      titulo="¿Queda así?"
      bajada={
        <>
          Solo puedes cambiarlo esta vez. <strong>Después no hay vuelta atrás.</strong>
        </>
      }
      className="aspecto-confirmar"
      retenido={guardando || reciente}
      pie={
        <>
          <Boton
            onClick={() => {
              if (!guardando) setSeguir(true);
            }}
          >
            Seguir cambiando
          </Boton>
          {/* Guardando no se apaga, solo no hace nada: apagado perdia el foco. */}
          <Boton
            tipo="principal"
            onClick={() => {
              if (!guardando && !reciente) guardar();
            }}
          >
            {guardando ? 'Guardando…' : 'Que quede así'}
          </Boton>
        </>
      }
    >
      {error !== null && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="escenario aspecto-foco">
        <figure>
          <Fighter appearance={aspecto} slug={slug} />
          <figcaption className="cartel">{nombre}</figcaption>
        </figure>
      </div>
    </Modal>
  );
}

export function EditorAspecto({
  nombre,
  slug,
  inicial,
  original,
  guardar,
  unaVez,
  alCerrar,
}: {
  nombre: string;
  slug: string;
  /** Con lo que se abre. */
  inicial: Aspecto;
  /** Adonde lleva «Volver al del nombre». Sin el, vuelve al inicial: «Como estaba». */
  original?: Aspecto;
  /** `delNombre`: sin tocar, o devuelto al del nombre. Elegir algo que se ve igual no lo es. */
  guardar: (a: Aspecto, delNombre: boolean) => void;
  /** Guardar no tiene vuelta atras: se pregunta antes, y el modal lo cierra quien guarda. */
  unaVez?: {
    abierto: boolean;
    guardando: boolean;
    error: string | null;
    olvidarError: () => void;
  };
  alCerrar: () => void;
}) {
  const id = useId();
  const [aspecto, setAspecto] = useState(inicial);
  const [delNombre, setDelNombre] = useState(inicial === original);
  const [grupo, setGrupo] = useState<(typeof GRUPOS_ASPECTO)[number]['id']>('cuerpo');
  const [preguntando, setPreguntando] = useState(false);
  // Lo que salio al azar, para el lector de pantalla: el dibujo cambia sin decir nada.
  const [salio, setSalio] = useState('');
  const guardando = unaVez?.guardando ?? false;
  const actual = GRUPOS_ASPECTO.find((g) => g.id === grupo);

  const escena = useRef<HTMLDivElement>(null);
  const mover = (pasos: Keyframe[], duration: number) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const svg of escena.current?.querySelectorAll('svg') ?? []) {
      for (const a of svg.getAnimations()) a.cancel();
      svg.animate(pasos, { duration, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
  };

  const poner = (a: Aspecto, entero = false, sigueDelNombre = false) => {
    mover(entero ? VUELTA : BOTE, entero ? 420 : 280);
    setAspecto(a);
    setDelNombre(sigueDelNombre);
    setSalio('');
  };
  const sortear = () => {
    const a = alAzar(aspecto);
    poner(a, true);
    const nombreDe = (campo: CampoAspecto) => nombrePuesto(campo, a).toLowerCase();
    setSalio(`Otro aspecto: ${nombreDe('hair')} y ${nombreDe('outfit')}.`);
  };
  const sortearUno = (campo: CampoAspecto, titulo: string) => {
    const a = alAzarUno(campo, aspecto);
    poner(a);
    setSalio(`${titulo}: ${nombrePuesto(campo, a)}.`);
  };
  // El sexo se elige aparte: volver al del nombre no lo cambia.
  const vuelta: Aspecto =
    original === undefined ? inicial : { ...original, gender: aspecto.gender };
  const sinCambios = seVenIguales(aspecto, vuelta);

  const atajos = (
    <div className="aspecto-atajos">
      <button type="button" className="boton-texto" onClick={sortear}>
        Todo al azar
      </button>
      {/* aria-disabled y no disabled: al pulsarlo se apaga, y el foco se perdia. */}
      <button
        type="button"
        className="boton-texto"
        aria-disabled={sinCambios}
        onClick={() => {
          if (!sinCambios) poner(vuelta, true, true);
        }}
      >
        {original === undefined ? 'Como estaba' : 'Volver al del nombre'}
      </button>
    </div>
  );

  const pie =
    unaVez === undefined ? (
      <>
        {atajos}
        <BotonListo onClick={() => guardar(aspecto, delNombre)}>Listo</BotonListo>
      </>
    ) : (
      <>
        {atajos}
        <Boton tipo="principal" disabled={sinCambios} onClick={() => setPreguntando(true)}>
          Guardar
        </Boton>
      </>
    );

  // En el body: no hereda los estilos del cartel de la portada ni queda dentro de otro modal.
  return createPortal(
    <>
      <Modal
        abierto={unaVez?.abierto ?? true}
        alCerrar={alCerrar}
        titulo="Su aspecto"
        bajada={nombre}
        className="aspecto-modal"
        retenido={guardando}
        pie={pie}
      >
        <div className="aspecto" inert={guardando}>
          <p role="status" className="solo-lector">
            {salio}
          </p>
          <div
            ref={escena}
            className="escenario aspecto-escena"
            data-cerca={grupo === 'cara' || grupo === 'pelo'}
          >
            <Fighter appearance={aspecto} slug={slug} />
            {/* En el movil la escena es baja: la cara y el pelo se ven de cerca. */}
            <Muestra aspecto={aspecto} slug={slug} caja="busto" />
          </div>
          <div className="aspecto-panel">
            <div className="solapas" role="group" aria-label="Qué cambiar">
              {GRUPOS_ASPECTO.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={g.id === grupo}
                  onClick={() => setGrupo(g.id)}
                >
                  {g.titulo}
                </button>
              ))}
            </div>
            {/* Con clave: cada solapa empieza arriba. */}
            <div className="aspecto-rasgos" key={grupo}>
              {grupo === 'cuerpo' && (
                <Rasgo
                  titulo="Sexo"
                  puesto={SEXOS.find((s) => s.valor === aspecto.gender)?.nombre ?? ''}
                >
                  <div className="aspecto-muestras">
                    {SEXOS.map(({ valor, nombre: sexo }) => (
                      <Casilla
                        key={valor}
                        grupo={`${id}-sexo`}
                        nombre={sexo}
                        puesta={aspecto.gender === valor}
                        alElegir={() => poner({ ...aspecto, gender: valor }, false, delNombre)}
                      >
                        <Muestra
                          aspecto={{ ...aspecto, gender: valor }}
                          slug={slug}
                          caja="cuerpo"
                        />
                      </Casilla>
                    ))}
                  </div>
                </Rasgo>
              )}
              {actual?.campos.map(({ campo, titulo }) => {
                const opciones = opcionesDe(campo, aspecto);
                if (opciones.length === 0) return null;
                const colores = COLORES[campo];
                const puesta = marcada(campo, aspecto);
                return (
                  <Rasgo
                    key={campo}
                    titulo={titulo}
                    puesto={nombrePuesto(campo, aspecto)}
                    sortear={() => sortearUno(campo, titulo)}
                  >
                    <div className={colores === undefined ? 'aspecto-muestras' : 'aspecto-colores'}>
                      {opciones.map((o) => (
                        <Casilla
                          key={o.valor}
                          grupo={`${id}-${campo}`}
                          nombre={o.nombre}
                          puesta={o.valor === puesta}
                          alElegir={() => poner({ ...aspecto, [campo]: o.valor })}
                          color={colores?.[o.valor]}
                        >
                          <Muestra
                            aspecto={{ ...aspecto, [campo]: o.valor }}
                            slug={slug}
                            caja={ENCUADRE[campo] ?? 'cara'}
                            gesto={
                              campo === 'mouth' && o.valor === BOCA_MELLADA ? 'alegria' : 'neutral'
                            }
                          />
                        </Casilla>
                      ))}
                    </div>
                  </Rasgo>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>
      {unaVez !== undefined && preguntando && (
        <Confirmar
          nombre={nombre}
          slug={slug}
          aspecto={aspecto}
          abierto={unaVez.abierto}
          guardando={guardando}
          error={unaVez.error}
          guardar={() => guardar(aspecto, delNombre)}
          alCerrar={() => {
            setPreguntando(false);
            unaVez.olvidarError();
          }}
        />
      )}
    </>,
    document.body,
  );
}
