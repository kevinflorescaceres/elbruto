/**
 * Reproductor del combate con PixiJS y GSAP (PLAN.md fase 4).
 *
 * El guion lo construye `fightScene.ts`, que es puro y esta probado. Aqui solo
 * se monta el lienzo, se ata la linea de tiempo y se exponen los controles.
 */
import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { Application } from 'pixi.js';
// Las extensiones del navegador van en este mismo trozo. Sin esto, Pixi las pide
// por su cuenta al arrancar, otro viaje de red despues de bajar este fichero.
import 'pixi.js/browser';
// La CSP no permite eval (app.ts). Pixi genera sus sincronizadores de uniforms
// con new Function salvo que se cargue esta variante, que los hace sin eval.
import 'pixi.js/unsafe-eval';
/*
 * El renderer de WebGL, en este mismo trozo. Pixi lo importa dinamicamente al
 * arrancar (`autoDetectRenderer`), y eso era una segunda bajada que solo empieza
 * cuando acaba esta: en 4G lento, casi 3 s mas hasta el primer fotograma.
 * Exportarlo obliga al empaquetador a meterlo aqui; el import dinamico de Pixi
 * lo encuentra ya cargado. WebGPU y Canvas siguen aparte: casi nunca se usan.
 */
export { WebGLRenderer } from 'pixi.js';
import { aEntero, LIENZO } from '@camorra/shared';
import { esDuo, peleonesDe, type CualquierCombate } from './combate.js';
import { finDeLaEntrada, pieEn, planFight, turnoEn, type Pie, type Scene } from './fightScene.js';
import { SIZE } from './pixiScene.js';
import { EN_VERTICAL, ENCUADRE, type Formacion } from './escala.js';
import { ajustarResolucion, ajustarVelocidad, buildTimeline } from './timeline.js';
import { montarCarteles } from './carteles.js';
import { avanzarHilo, EscenaCombate, pintarHilo, type Lectura } from './EscenaCombate.js';
import { guardarVelocidad, leerVelocidad, siguienteVelocidad } from './velocidad.js';
import type { Final } from './FinCombate.js';
import { SinEscena } from './SinEscena.js';
import { contarFotogramas, empezarEspera, mandarMedida } from './medida.js';
import { vigiaDeRitmo } from './ritmoAdaptativo.js';
import { enElSitio, ESCENARIOS, escenarioDe } from './art/escenarios.js';

/**
 * En una pantalla ancha el lienzo se estira por encima de SIZE: hasta aqui se dibuja a su
 * tamano de verdad, o las lineas y las letras salian pixeladas. El vigia de ritmo lo rebaja
 * si el equipo no da.
 */
const AMPLIACION_MAXIMA = 2;

/**
 * Densidad de pantalla hasta la que se dibuja. Muchos telefonos tienen 3, y ahi son un 30 %
 * menos de pixeles por fotograma con el trazo casi igual de limpio. A 2 iba el doble de rapido
 * que a 3, pero se veia mas blando.
 */
const DENSIDAD_MAXIMA = 2.5;

/**
 * Pixeles de verdad por pixel de escena. El lienzo se dibuja a SIZE y `cover` lo
 * escala para llenar su hueco: en un movil lo encoge a la mitad, y dibujarlo a
 * la densidad entera de la pantalla era pintar cuatro veces los pixeles que se
 * ven, en cada fotograma.
 */
function resolucion(contenedor: HTMLElement, alto: number, rebaja = 1): number {
  const { width, height } = contenedor.getBoundingClientRect();
  const escala = Math.max(width / SIZE.width, height / alto);
  const densidad = Math.min(DENSIDAD_MAXIMA, window.devicePixelRatio || 1);
  const plena = escala > 0 ? densidad * Math.min(AMPLIACION_MAXIMA, escala) : densidad;
  // La rebaja del vigia de ritmo nunca deja el lienzo por debajo de 0.75: mas
  // blando que eso, los trazos finos se deshacen.
  return Math.min(plena, Math.max(RESOLUCION_MINIMA, plena * rebaja));
}

/**
 * Lo que se ve de la escena a lo ancho, en unidades suyas. En un movil en vertical son 512 de
 * 1440: el lienzo mide solo eso, y no se pinta lo que `cover` recortaria. Dibujarla entera eran
 * tres veces los pixeles que se ven.
 */
function anchoVisible(contenedor: HTMLElement, alto: number): number {
  const { width, height } = contenedor.getBoundingClientRect();
  return height > 0 ? Math.min(SIZE.width, Math.ceil((alto * width) / height)) : SIZE.width;
}

/** En un telefono en vertical, los bichos delante; con cuatro peleones no caben asi. */
const formacionDe = (replay: CualquierCombate): Formacion =>
  !esDuo(replay) && window.matchMedia(EN_VERTICAL).matches ? 'delante' : 'lados';

/** De aqui no baja la resolucion adaptativa (ver `ritmoAdaptativo.ts`). */
const RESOLUCION_MINIMA = 0.75;

export function FightPlayer({
  replay,
  alTerminar,
  texto,
  lectura,
  otraVez,
  resultado,
}: {
  replay: CualquierCombate;
  /** «Resultado» en la barra al acabar: reabre el modal del final. `abierto`, si ya lo esta. */
  resultado?: { abrir: () => void; boton: Ref<HTMLButtonElement>; abierto: boolean };
  /** Para volver a verlo desde fuera: el modal del final («Ver la pelea otra vez»). */
  otraVez?: Ref<(() => void) | null>;
  /** Avisa de como acabo, y con nulo al volver a empezar. */
  alTerminar?: (final: Final | null) => void;
  /** El combate en texto: pasa tal cual al marco. */
  texto?: ReactNode;
  lectura?: Lectura;
}) {
  const host = useRef<HTMLDivElement>(null);
  // El relleno de cada barra del marcador, por id de peleon (`A`, `B` o `A0`...`B1`).
  const barras = useRef<Record<string, HTMLDivElement | null>>({});
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const carteles = useRef<HTMLElement | null>(null);
  const app = useRef<Application | null>(null);
  const escenaActual = useRef<Scene | null>(null);
  const hilo = useRef<HTMLInputElement>(null);
  const [duracion, setDuracion] = useState(1);
  const [turno, setTurno] = useState(-1);
  // Arrastrando el hilo: si iba andando, al soltarlo sigue. Nulo, si nadie lo tiene cogido.
  const alSoltar = useRef<'seguir' | 'quieto' | null>(null);
  // Si el lienzo esta a la vista. Fuera de ella no se dibuja (ver mas abajo).
  const [aLaVista, setALaVista] = useState(true);
  const [listo, setListo] = useState(false);
  const [fallo, setFallo] = useState(false);
  // Quien pide menos movimiento no deberia encontrarse un combate animandose solo.
  const sinMovimiento =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [reproduciendo, setReproduciendo] = useState(!sinMovimiento);
  // Con menos movimiento espera parado: hasta que se pulse, no hay nada que «seguir».
  const [empezado, setEmpezado] = useState(!sinMovimiento);
  const [velocidad, setVelocidad] = useState(leerVelocidad);
  const [pie, setPie] = useState<Pie | null>(null);
  const [terminado, setTerminado] = useState(false);
  const [vista, setVista] = useState(false);
  const saltado = useRef(false);
  const modalAbierto = resultado?.abierto ?? false;

  useEffect(() => {
    alTerminar?.(!terminado ? null : saltado.current ? 'saltado' : 'visto');
  }, [terminado, alTerminar]);

  /*
   * Los botones leen `timeline.current` al pulsarlos, nunca al pintar: girar el telefono
   * cambia la linea de tiempo sin que React repinte, y mandaban sobre la vieja.
   */
  const verOtraVez = (): void => {
    const tl = timeline.current;
    if (tl === null) return;
    // restart() no dispara las llamadas: sin esto quedaria el pie del final.
    setPie(null);
    saltado.current = false;
    tl.restart();
    setEmpezado(true);
    setReproduciendo(true);
    setTerminado(false);
  };
  useImperativeHandle(otraVez, () => verOtraVez);

  const pausa = (): void => {
    const tl = timeline.current;
    if (tl === null) return;
    if (reproduciendo) tl.pause();
    else if (tl.progress() === 1) {
      setPie(null);
      tl.restart();
    } else tl.resume();
    setEmpezado(true);
    setReproduciendo(!reproduciendo);
  };

  const alFinal = (): void => {
    saltado.current = true;
    timeline.current?.progress(1);
    setReproduciendo(false);
    setTerminado(true);
    setVista(true);
  };

  const buscar = (segundo: number): void => {
    const tl = timeline.current;
    if (tl === null) return;
    // Desde el final tambien sigue: quien vuelve atras es para ver algo de nuevo.
    alSoltar.current ??= reproduciendo || terminado ? 'seguir' : 'quieto';
    saltado.current = false;
    // Callada: si no, daria de golpe todos los avisos que cruza, el del final incluido.
    tl.pause().time(segundo, true);
    if (escenaActual.current !== null) {
      setPie(pieEn(escenaActual.current, segundo));
      setTurno(turnoEn(escenaActual.current.inicios, segundo));
    }
    setEmpezado(true);
    setTerminado(false);
    if (app.current?.ticker.started === false) app.current.render();
  };

  const soltar = (): void => {
    const tl = timeline.current;
    const luego = alSoltar.current;
    alSoltar.current = null;
    if (tl === null || luego === null) return;
    if (tl.progress() === 1) {
      alFinal();
      return;
    }
    if (luego === 'quieto') return;
    tl.play();
    setReproduciendo(true);
  };

  const irATurno = (n: number): void => {
    const inicio = escenaActual.current?.inicios[n];
    if (inicio === undefined) return;
    buscar(inicio);
    pintarHilo(hilo.current, inicio, duracion);
    soltar();
  };

  /*
   * El espacio pausa, como en cualquier video, mientras la pelea se vea y el foco no este en algo
   * que ya lo usa (un boton, un enlace, un campo). El hilo no hace nada con el.
   */
  const alEspacio = useRef<(() => void) | null>(null);
  useEffect(() => {
    alEspacio.current = listo && aLaVista && !terminado ? pausa : null;
  });
  useEffect(() => {
    const alTeclado = (e: KeyboardEvent): void => {
      if (e.key !== ' ' || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      if (alEspacio.current === null || document.querySelector('dialog[open]') !== null) return;
      const foco = e.target instanceof Element ? e.target : null;
      const ocupado = foco?.closest('button, a, input, select, textarea, summary') ?? null;
      if (ocupado !== null && ocupado !== hilo.current) return;
      e.preventDefault();
      if (!e.repeat) alEspacio.current();
    };
    document.addEventListener('keydown', alTeclado);
    return () => document.removeEventListener('keydown', alTeclado);
  }, []);

  useEffect(() => {
    const contenedor = host.current;
    if (contenedor === null) return;

    // StrictMode monta dos veces en desarrollo: si el init asincrono termina
    // despues de desmontar, hay que tirar la aplicacion en vez de pintarla.
    let cancelado = false;
    let vigia: ResizeObserver | null = null;
    const vertical = window.matchMedia(EN_VERTICAL);
    let alGirar: (() => void) | null = null;
    // Lo que se anota de como fue verla (medida.ts). Nulo hasta que esta lista y tras mandarlo.
    const espera = empezarEspera();
    let medir: (() => void) | null = null;
    const alIrse = (): void => medir?.();
    window.addEventListener('pagehide', alIrse);
    const mirador = new IntersectionObserver(([entrada]) => {
      if (entrada !== undefined) setALaVista(entrada.isIntersecting);
    });
    mirador.observe(contenedor);

    void (async () => {
      try {
        const aplicacion = new Application();
        let formacion = formacionDe(replay);
        await aplicacion.init({
          width: anchoVisible(contenedor, ENCUADRE[formacion].alto),
          height: ENCUADRE[formacion].alto,
          background: aEntero(LIENZO.fondo),
          antialias: true,
          skipExtensionImports: true,
          // Sin autoDensity: el tamano en CSS lo pone este componente (100%), y
          // autoDensity lo pisaria en pixeles a cada cambio de resolucion.
          resolution: resolucion(contenedor, ENCUADRE[formacion].alto),
        });

        if (cancelado) {
          aplicacion.destroy(true, { children: true });
          return;
        }

        app.current = aplicacion;
        // El lienzo llena la ventana. Si es mas estrecha que la escena, se pierden los LADOS
        // (`encuadrar`), nunca lo de arriba: ahi estan el marcador y las cabezas.
        aplicacion.canvas.style.width = '100%';
        aplicacion.canvas.style.height = '100%';
        aplicacion.canvas.style.objectFit = 'cover';
        contenedor.appendChild(aplicacion.canvas);
        // En un movil flojo, si el ritmo no da, se dibuja a menos resolucion.
        const ritmo = vigiaDeRitmo();
        // El lienzo, al ancho que se ve, con el centro de la escena en su centro.
        const encuadrar = (nueva: number): void => {
          const { alto } = ENCUADRE[formacion];
          const ancho = anchoVisible(contenedor, alto);
          aplicacion.renderer.resize(ancho, alto, nueva);
          aplicacion.stage.x = (ancho - SIZE.width) / 2;
        };
        encuadrar(aplicacion.renderer.resolution);
        const redimensionar = (): void => {
          const { alto } = ENCUADRE[formacion];
          const nueva = resolucion(contenedor, alto, ritmo.rebaja);
          const otroAncho = anchoVisible(contenedor, alto) !== aplicacion.screen.width;
          if (otroAncho || Math.abs(nueva - aplicacion.renderer.resolution) > 0.05) {
            encuadrar(nueva);
            // El fondo va en una textura a la resolucion de antes: se veria blando.
            if (timeline.current !== null) {
              ajustarResolucion(timeline.current, nueva, aplicacion.screen.width);
            }
            // Parado, nadie volveria a pintarlo a la medida nueva.
            if (!aplicacion.ticker.started) aplicacion.render();
          }
        };
        // `elapsedMS` y no `deltaMS`: este lo recorta Pixi a 100 ms, y el vigia
        // necesita ver las pausas de verdad para no contarlas como ritmo.
        const contador = contarFotogramas();
        aplicacion.ticker.add((ticker) => {
          contador.fotograma(ticker.elapsedMS);
          if (ritmo.fotograma(ticker.elapsedMS) !== null) redimensionar();
        });
        // Girar el movil o cambiar la ventana cambia lo que ocupa el lienzo.
        vigia = new ResizeObserver(redimensionar);
        vigia.observe(contenedor);

        const capa = montarCarteles(contenedor);
        carteles.current = capa;
        const montar = (): { tl: gsap.core.Timeline; entrada: number } => {
          const escena = planFight(replay, formacion);
          const tl = buildTimeline(aplicacion.stage, escena, setPie, barras.current, {
            menosMovimiento: sinMovimiento,
            resolucion: aplicacion.renderer.resolution,
            ancho: aplicacion.screen.width,
            carteles: capa,
          });
          // Al acabar solo, el boton seguia diciendo "Pausa" sin nada que pausar.
          tl.eventCallback('onComplete', () => {
            setReproduciendo(false);
            setTerminado(true);
            setVista(true);
          });
          tl.eventCallback('onUpdate', () => {
            avanzarHilo(hilo.current, tl.time(), tl.duration());
            // Repinta solo al cambiar de turno, no en cada fotograma.
            setTurno(turnoEn(escena.inicios, tl.time()));
          });
          timeline.current = tl;
          escenaActual.current = escena;
          return { tl, entrada: finDeLaEntrada(escena) };
        };
        const { tl, entrada } = montar();
        setDuracion(tl.duration());
        // Pausado donde ya ha entrado todo el reparto: en el segundo 0 no hay nadie.
        if (sinMovimiento) {
          tl.pause(entrada);
          pintarHilo(hilo.current, entrada, tl.duration());
        }
        /*
         * Girar el telefono cambia la formacion, y con ella donde pisa cada uno: se monta
         * otra vez y sigue por donde iba. Los tiempos son los mismos en las dos.
         */
        alGirar = () => {
          const vieja = timeline.current;
          if (vieja === null || formacionDe(replay) === formacion) return;
          formacion = formacionDe(replay);
          const [punto, parada, velocidad] = [vieja.time(), vieja.paused(), vieja.timeScale()];
          vieja.kill();
          for (const hijo of aplicacion.stage.removeChildren()) hijo.destroy({ children: true });
          capa.replaceChildren();
          const { alto } = ENCUADRE[formacion];
          const nueva = resolucion(contenedor, alto, ritmo.rebaja);
          encuadrar(nueva);
          const { tl: otra } = montar();
          ajustarVelocidad(otra, velocidad);
          // Callada: los avisos de por medio (el pie, el final) ya se dieron.
          otra.time(punto, true).paused(parada);
          if (!aplicacion.ticker.started) aplicacion.render();
        };
        vertical.addEventListener('change', alGirar);
        const listaMs = Math.round(performance.now() - espera.desde);
        medir = () => {
          const visto = contador.resumen();
          if (visto === null) return;
          medir = null;
          mandarMedida({
            ...visto,
            entrada: espera.entrada,
            modo: esDuo(replay) ? '2v2' : '1v1',
            listaMs,
            rebaja: ritmo.rebaja,
            densidad: window.devicePixelRatio || 1,
            ancho: window.innerWidth,
          });
        };
        setListo(true);
      } catch (error) {
        // El detalle va a la consola: en pantalla, un mensaje en ingles de WebGL no
        // le dice nada al jugador.
        console.error(error);
        if (cancelado) return;
        // Pudo fallar con el lienzo ya creado: que no siga pintando algo que no se ve.
        app.current?.ticker.stop();
        setFallo(true);
      }
    })();

    return () => {
      cancelado = true;
      medir?.();
      window.removeEventListener('pagehide', alIrse);
      if (alGirar !== null) vertical.removeEventListener('change', alGirar);
      vigia?.disconnect();
      mirador.disconnect();
      timeline.current?.kill();
      timeline.current = null;
      carteles.current?.remove();
      carteles.current = null;
      app.current?.destroy(true, { children: true });
      app.current = null;
    };
  }, [replay, sinMovimiento]);

  useEffect(() => {
    if (timeline.current !== null) ajustarVelocidad(timeline.current, velocidad);
  }, [velocidad, listo]);

  /*
   * Pixi redibuja el lienzo entero en cada fotograma aunque nada se mueva: en
   * pausa, al acabar y con el lienzo fuera de la pantalla seguia a 60 por
   * segundo (el hilo principal al 100 % con la GPU por software; en un movil,
   * bateria y calor en la tarjeta del final, donde la gente se queda). Todo lo
   * que se mueve lo mueve la linea de tiempo de GSAP: si no corre o no se ve,
   * se para el reloj de Pixi y se pinta una vez el estado en que quedo (tras
   * pausar, saltar al final o cambiar la velocidad, que rehace las caras).
   * Fuera de la vista, la linea de tiempo sigue su curso: al volver se pinta
   * donde va.
   */
  useEffect(() => {
    const aplicacion = app.current;
    if (!listo || aplicacion === null) return;
    if (reproduciendo && aLaVista) {
      aplicacion.ticker.start();
      return;
    }
    aplicacion.ticker.stop();
    aplicacion.render();
  }, [listo, reproduciendo, aLaVista, velocidad, terminado]);

  useEffect(() => {
    if (!listo || carteles.current === null) return;
    // Se borra la letra y el modal nace del cartel vacio (`ESPERA_LETRA`, FinCombate.tsx).
    const conEstreno = terminado && !sinMovimiento && !saltado.current;
    carteles.current.classList.toggle('se-borra', conEstreno);
  }, [listo, terminado, sinMovimiento]);

  useEffect(() => {
    if (!listo || carteles.current === null) return;
    // El modal ocupa su sitio. Al cerrarlo, el cartel vuelve con «Gana X».
    carteles.current.classList.toggle('fuera', modalAbierto);
    if (modalAbierto) carteles.current.classList.remove('se-borra');
  }, [listo, modalAbierto]);

  // El sitio, que en el lienzo dice la medalla: asi lo oye tambien el lector.
  const escenario = ESCENARIOS[escenarioDe(replay.seed)];
  const sitio = escenario === undefined ? '' : enElSitio(escenario);
  const preparados =
    sitio === '' ? 'Preparados…' : `${sitio[0]?.toUpperCase()}${sitio.slice(1)}. Preparados…`;

  if (fallo)
    return (
      <SinEscena
        replay={replay}
        motivo="sin-lienzo"
        {...(alTerminar !== undefined && { alTerminar })}
        {...(resultado !== undefined && { resultado })}
        texto={texto}
      />
    );

  return (
    <EscenaCombate
      peleones={peleonesDe(replay)}
      {...(resultado !== undefined && { resultado })}
      barras={(id) => (el) => {
        barras.current[id] = el;
      }}
      lienzo={host}
      hilo={hilo}
      terminado={terminado}
      texto={texto}
      pie={listo ? preparados : 'Montando la escena…'}
      {...(lectura !== undefined && { lectura })}
      narracion={pie}
      controles={
        !listo
          ? undefined
          : {
              reproduciendo,
              empezado,
              vista,
              velocidad,
              duracion,
              buscar,
              soltar,
              pausa,
              acelerar: () => {
                const nueva = siguienteVelocidad(velocidad);
                setVelocidad(nueva);
                guardarVelocidad(nueva);
              },
              alFinal,
              otraVez: verOtraVez,
              turno,
              irATurno,
            }
      }
    />
  );
}
