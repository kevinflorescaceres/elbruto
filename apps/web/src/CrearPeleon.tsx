/**
 * Crear un peleon: la escena con quien saldria, el formulario y lo que hay que hacer
 * al crearlo. En la portada de quien llega el formulario va en el hero (HeroPortada);
 * quien ya juega lo abre en un modal. Tambien lo usan la ficha ajena y los finales de
 * combate (quien llega por un enlace compartido y aun no tiene peleon).
 */
import { useDeferredValue, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import {
  aparienciaCompleta,
  createBrute,
  type AparienciaElegida,
  type Brute,
  type Gender,
} from '@camorra/engine';
import { NAME_MAX, type BruteProfile } from '@camorra/shared';
import { api, ApiError } from './api.js';
import { Boton, Tarjeta } from './ui.js';
import { armaVisible } from './art/Fighter.js';
import { type Aspecto, seVenIguales } from './art/opciones.js';
import { EditorAspecto } from './EditorAspecto.js';
import { Escenario, type Figura } from './Escenario.js';
import { ayudaNombre, faltaParaCrear } from './nombre.js';
import { segun } from './genero.js';
import { anadirPendiente, type EnlacePendiente } from './enlacesPendientes.js';

/**
 * El nombre, el sexo, su ayuda y la creacion. El sexo empieza sin elegir: nada
 * decide por el jugador. Al crear, el enlace de recuperacion se
 * guarda como pendiente: se ensena una sola vez y no hay endpoint para volver a
 * pedirlo, asi que no puede depender de que la pantalla siga montada.
 */
export function useCrearPeleon(
  masterSlug: string | undefined,
  alCrear: (brute: BruteProfile, pendientes: EnlacePendiente[]) => void,
) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  // El aspecto elegido, sin el sexo. Null: el que sale del nombre. Sobrevive a cambiar de nombre.
  const [elegida, setElegida] = useState<AparienciaElegida | null>(null);
  const ayuda = ayudaNombre(name);
  const create = useMutation({
    mutationFn: () => {
      // El formulario ya lo pide antes de enviar; esto es solo para el tipo.
      if (gender === null) throw new Error('Falta elegir si es hombre o mujer');
      // Con el mismo que sale del nombre no se elige nada, y le queda su cambio.
      const suya =
        elegida !== null && !seVenIguales({ ...elegida, gender }, delNombre(name, gender).aspecto)
          ? elegida
          : undefined;
      return api.createBrute(name, gender, masterSlug, suya);
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      setName('');
      setGender(null);
      setElegida(null);
      alCrear(
        data.brute,
        anadirPendiente({
          slug: data.brute.slug,
          nombre: data.brute.name,
          url: `${window.location.origin}${data.claimUrl}`,
        }),
      );
    },
  });
  // «Ese nombre ya está cogido» habla del nombre de antes: con otro, sobra.
  const olvidarError = () => {
    if (create.isError) create.reset();
  };
  const proponer = useMutation({
    mutationFn: (_alPedirlo: string) => api.nombrePropuesto(),
    onSuccess: ({ name: propuesto }, alPedirlo) => {
      olvidarError();
      // Si mientras llegaba ha escrito el suyo, el suyo manda.
      setName((actual) => (actual === alPedirlo ? propuesto : actual));
    },
  });
  return {
    name,
    escribir: (nuevo: string) => {
      olvidarError();
      if (proponer.isError) proponer.reset();
      setName(nuevo);
    },
    gender,
    setGender,
    elegida,
    /** Lo tocado se guarda aunque hoy se vea como el del nombre: con otro nombre dejaria de serlo. */
    personalizar: (aspecto: Aspecto, sinTocar: boolean) => {
      const { gender: sexo, ...cara } = aspecto;
      setGender(sexo);
      setElegida(sinTocar ? null : cara);
    },
    volverAlDelNombre: () => setElegida(null),
    ayuda,
    create,
    proponer,
  };
}

/** Quien saldria con ese nombre, sin elegir nada. */
function delNombre(name: string, gender: Gender): { aspecto: Aspecto; slug: string } {
  const { appearance, slug } = createBrute(name.trim(), gender);
  return { aspecto: aparienciaCompleta(appearance, slug), slug };
}

export type NuevoPeleon = ReturnType<typeof useCrearPeleon>;

export const SEXOS: { valor: Gender; texto: string }[] = [
  { valor: 'male', texto: 'Hombre' },
  { valor: 'female', texto: 'Mujer' },
];

/** Quien hace de silueta mientras no hay nombre. */
const NADIE = SEXOS.map(({ valor }) => createBrute('Nadie', valor));

const figura = (brute: Brute, nombre: string | undefined, sombra = false): Figura => ({
  appearance: brute.appearance,
  slug: brute.slug,
  weapon: armaVisible(brute.weapons),
  ...(nombre !== undefined && { nombre }),
  sombra,
});

/**
 * Quien saldria con el nombre escrito. El servidor crea el peleon con
 * `createBrute(name.trim(), gender)` y rechaza los nombres repetidos sin anadir
 * sufijo, asi que es exactamente el que se guardara. Sin sexo elegido ensena los
 * dos; al elegir, el elegido va al centro y el otro se desvanece.
 *
 * Si alguien lo recluta, quien recluta se queda en su sitio y el nuevo sale al lado.
 */
/** Quien saldria con ese nombre y lo elegido, de hombre y de mujer. Null mientras el nombre no vale. */
export function useCandidatos({ name, ayuda, elegida }: NuevoPeleon): Brute[] | null {
  // Diferido: mientras se teclea rapido no se recalcula a cada letra.
  const diferido = useDeferredValue(ayuda.valido ? name.trim() : '');
  return useMemo(
    () =>
      diferido === ''
        ? null
        : SEXOS.map(({ valor }) => createBrute(diferido, valor, elegida ?? undefined)),
    [diferido, elegida],
  );
}

/** «Hombre» y «Mujer» los dicen los botones de debajo; tocar una figura tambien la elige. */
export function EscenaCrear({ nuevo }: { nuevo: NuevoPeleon }) {
  const brutes = useCandidatos(nuevo);
  const i = SEXOS.findIndex((s) => s.valor === nuevo.gender);
  const figuras = (brutes ?? NADIE).map((b, j) =>
    figura(b, brutes !== null && i === j ? b.name : undefined, brutes === null),
  );
  return (
    <Escenario
      className="escena-crear"
      figuras={figuras}
      elegida={i === -1 ? null : i}
      alTocar={(j) => {
        const sexo = SEXOS[j];
        if (sexo !== undefined) nuevo.setGender(sexo.valor);
      }}
    />
  );
}

/**
 * Hombre o mujer, como un grupo de radios accesible: una sola parada de
 * tabulador, y las flechas mueven la seleccion (patron radiogroup de WAI-ARIA).
 * Sin nada marcado, la parada es la primera opcion.
 */
function ElegirSexo({
  gender,
  setGender,
  idError,
}: {
  gender: Gender | null;
  setGender: (g: Gender) => void;
  /** Se pulso «Crear» sin elegir: el id del texto que lo dice. */
  idError?: string;
}) {
  const id = useId();
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const actual = SEXOS.findIndex((o) => o.valor === gender);

  const alPulsarTecla = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const paso =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (paso === 0) return;
    e.preventDefault();
    const siguiente = (i + paso + SEXOS.length) % SEXOS.length;
    const opcion = SEXOS[siguiente];
    if (opcion === undefined) return;
    setGender(opcion.valor);
    botones.current[siguiente]?.focus();
  };

  return (
    <div>
      <div className="crear-rotulo">
        <span id={id} className="sexo-nota">
          Solo cambia el aspecto.
        </span>
      </div>
      <div
        className="sexo"
        role="radiogroup"
        aria-label="Sexo"
        aria-describedby={idError === undefined ? id : `${id} ${idError}`}
        aria-invalid={idError !== undefined}
      >
        {SEXOS.map((opcion, i) => {
          const marcada = opcion.valor === gender;
          return (
            <button
              key={opcion.valor}
              ref={(el) => {
                botones.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={marcada}
              tabIndex={marcada || (actual === -1 && i === 0) ? 0 : -1}
              className="boton sexo-opcion"
              onClick={() => setGender(opcion.valor)}
              onKeyDown={(e) => alPulsarTecla(e, i)}
            >
              {/* La marca dice cual esta elegida sin depender del color. */}
              <span className="sexo-marca" aria-hidden="true">
                ✓
              </span>
              {opcion.texto}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function FormularioCrear({
  nuevo: {
    name,
    escribir,
    gender,
    setGender,
    elegida,
    personalizar,
    volverAlDelNombre,
    ayuda,
    create,
    proponer,
  },
}: {
  nuevo: NuevoPeleon;
}) {
  const id = useId();
  const falta = faltaParaCrear(name, gender);
  /*
   * Con que nombre y sexo se pulso «Crear» antes de tiempo. En cuanto cambia algo se
   * olvida, y vuelve la ayuda de siempre.
   */
  const [intento, setIntento] = useState<string | null>(null);
  const actual = `${gender ?? ''}:${name}`;
  if (intento !== null && intento !== actual) setIntento(null);
  const avisa = falta !== null && intento === actual;
  // Con el nombre bien, lo unico que falta es el sexo: la ayuda lo dice.
  const textoAyuda =
    falta !== null && (avisa || falta.campo === 'sexo')
      ? falta.texto
      : falta === null && elegida !== null
        ? 'Ni el nombre ni el aspecto se pueden cambiar después.'
        : ayuda.texto;
  const esError = avisa || ayuda.tipo === 'error';
  // En una columna, el error sube junto a su campo: bajo «Crear» no se veia en un movil corto.
  const sitio = !esError ? '' : falta?.campo === 'sexo' ? 'tras-sexo' : 'tras-nombre';
  // Un doble toque llega antes de que `isPending` pinte el boton apagado.
  const enviando = useRef(false);
  const error = create.error ?? proponer.error;
  const formulario = useRef<HTMLFormElement>(null);
  const [editando, setEditando] = useState(false);

  /** Falta el nombre o el sexo: lo dice y lleva el foco alli. */
  const avisarFalta = (campo: 'nombre' | 'sexo') => {
    setIntento(actual);
    formulario.current
      ?.querySelector<HTMLElement>(campo === 'nombre' ? 'input' : '[role="radio"][tabindex="0"]')
      ?.focus();
  };

  const cuerpo = (
    <form
      ref={formulario}
      aria-label="Crear peleón"
      className="crear"
      onSubmit={(e) => {
        e.preventDefault();
        if (falta !== null) {
          avisarFalta(falta.campo);
          return;
        }
        if (enviando.current || create.isPending) return;
        enviando.current = true;
        create.mutate(undefined, {
          onSettled: () => {
            enviando.current = false;
          },
        });
      }}
    >
      <div>
        <div className="crear-rotulo">
          <label htmlFor={`${id}-nombre`} className="etiqueta">
            {/* Generico hasta que se elige: entonces ya es un peleon concreto. */}
            {segun(gender ?? undefined, 'Nombre del peleón', 'Nombre de la peleona')}
          </label>
          <button
            type="button"
            className="boton-texto crear-proponer"
            onClick={() => {
              if (!proponer.isPending && !create.isPending) proponer.mutate(name);
            }}
          >
            {name === '' ? 'Proponer uno' : 'Proponer otro'}
          </button>
        </div>
        {/* Es un nombre inventado y para siempre: sin autocorrector que lo cambie. */}
        <input
          id={`${id}-nombre`}
          value={name}
          onChange={(e) => escribir(e.target.value)}
          placeholder="Chirlo de la Cava"
          maxLength={NAME_MAX}
          aria-describedby={`${id}-ayuda`}
          aria-invalid={ayuda.tipo === 'error' || (avisa && falta.campo === 'nombre')}
          autoCapitalize="words"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
        />
      </div>
      <ElegirSexo
        gender={gender}
        setGender={setGender}
        idError={avisa && falta.campo === 'sexo' ? `${id}-ayuda` : undefined}
      />
      <div className="crear-aspecto">
        <Boton
          disabled={create.isPending}
          onClick={() => {
            if (falta !== null) avisarFalta(falta.campo);
            else setEditando(true);
          }}
        >
          Personalizar aspecto
        </Boton>
        {elegida !== null && (
          <button
            type="button"
            className="boton-texto"
            onClick={() => {
              volverAlDelNombre();
              // Desaparece al pulsarlo: el foco va al de al lado.
              formulario.current?.querySelector<HTMLElement>('.crear-aspecto .boton')?.focus();
            }}
          >
            Volver al del nombre
          </button>
        )}
      </div>
      <Boton type="submit" tipo="principal" disabled={create.isPending}>
        {create.isPending ? 'Creando…' : falta === null ? `Crear a ${name.trim()}` : 'Crear'}
      </Boton>
      {/* La regla antes de escribir, lo que falta mientras, y el error si se pulsa «Crear» sin ello. */}
      <p
        id={`${id}-ayuda`}
        className={esError ? `ayuda error ${sitio}` : 'ayuda apagado'}
        aria-live="polite"
      >
        {textoAyuda}
      </p>
      {error !== null && (
        <p className="error crear-error" role="alert">
          {error instanceof ApiError
            ? error.message
            : create.error !== null
              ? 'No se ha podido crear. Inténtalo otra vez.'
              : 'No se ha podido proponer un nombre. Escribe uno o inténtalo otra vez.'}
        </p>
      )}
    </form>
  );
  if (!editando || gender === null || falta !== null) return cuerpo;
  const { aspecto, slug } = delNombre(name, gender);
  // Fuera del formulario: dentro, un Intro en el editor lo enviaria.
  return (
    <>
      {cuerpo}
      <EditorAspecto
        nombre={name.trim()}
        slug={slug}
        inicial={elegida === null ? aspecto : { ...elegida, gender }}
        original={aspecto}
        guardar={personalizar}
        alCerrar={() => setEditando(false)}
      />
    </>
  );
}

/**
 * Crear sin salir de la pagina: para quien llega por un combate o una ficha
 * compartidos y aun no tiene peleon, que es casi todo el que llega (PRODUCT.md).
 * Antes solo habia un enlace a la portada, que le hacia empezar de cero. Al
 * crear va a la portada con el recien creado: ahi esta el enlace de recuperacion,
 * que se ensena una sola vez.
 */
export function CrearAqui({ titulo, aviso }: { titulo: string | null; aviso: string | null }) {
  const navigate = useNavigate();
  const nuevo = useCrearPeleon(undefined, (brute) => {
    void navigate('/', { state: { creado: brute } });
  });
  const cuerpo = (
    <div className="crear-aqui">
      {aviso !== null && <p className="apagado recluta-texto">{aviso}</p>}
      <EscenaCrear nuevo={nuevo} />
      <FormularioCrear nuevo={nuevo} />
    </div>
  );
  // Sin titulo (null), va suelto, sin tarjeta: dentro de un modal, que ya lo titula.
  if (titulo === null) return cuerpo;
  return (
    <Tarjeta>
      <h2>{titulo}</h2>
      {cuerpo}
    </Tarjeta>
  );
}
