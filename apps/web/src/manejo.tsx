/**
 * Que armas y que manas lleva al combate. Solo para el dueno, en la armeria.
 */
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  armasQueLleva,
  cupoDeManas,
  FISTS,
  getSkill,
  getWeapon,
  manasActivas,
  MANEJO_INICIAL,
  piezasDelCombate,
  WEAPONS,
  type Brute,
  type ManejoArmas,
  type Rotacion,
} from '@camorra/engine';
import { api, ApiError } from './api.js';
import { Boton } from './ui.js';

type Manas = Pick<Brute, 'skills' | 'level'>;

export function useManejo(slug: string, activo: boolean) {
  const queryClient = useQueryClient();
  const clave = ['manejo', slug];
  const manejo = useQuery({
    queryKey: clave,
    queryFn: () => api.manejo(slug),
    enabled: activo,
  });
  // Aparte de la mutacion y con el nombre de lo que se toco: el fallo puede llegar con otra ya elegida.
  const [fallo, setFallo] = useState<{ nombre: string; error: Error } | null>(null);
  // Con otro cambio en cola, lo que diga el servidor de este ya esta viejo.
  const esElUltimo = () => queryClient.isMutating({ mutationKey: clave }) === 1;
  // Lo ultimo que dio por bueno el servidor: a esto se vuelve, que releer tambien puede fallar.
  const confirmado = useRef<ManejoArmas>(undefined);
  const guardar = useMutation({
    mutationKey: clave,
    mutationFn: ({ nuevo }: { nombre: string; nuevo: ManejoArmas }) =>
      api.guardarManejo(slug, nuevo),
    // De una en una: cada peticion lleva el ajuste entero, y si se cruzan gana la vieja.
    scope: { id: `manejo-${slug}` },
    // La marca cambia al tocar, sin esperar al servidor; si falla, vuelve lo guardado.
    onMutate: async ({ nuevo }) => {
      setFallo(null);
      await queryClient.cancelQueries({ queryKey: clave });
      if (esElUltimo()) confirmado.current = queryClient.getQueryData<ManejoArmas>(clave);
      queryClient.setQueryData(clave, nuevo);
    },
    onSuccess: (guardado) => {
      confirmado.current = guardado;
      if (!esElUltimo()) return;
      setFallo(null);
      queryClient.setQueryData(clave, guardado);
    },
    onError: async (error, { nombre }) => {
      setFallo({ nombre, error });
      if (!esElUltimo()) return;
      queryClient.setQueryData(clave, confirmado.current);
      await queryClient.invalidateQueries({ queryKey: clave });
    },
  });
  const cambiar = (id: string, lleva: boolean) => {
    if (manejo.data === undefined) return;
    const otras = manejo.data.enCasa.filter((otra) => otra !== id);
    const cambio = id === FISTS.id ? { punos: lleva } : { enCasa: lleva ? otras : [...otras, id] };
    guardar.mutate({ nombre: getWeapon(id).name, nuevo: { ...manejo.data, ...cambio } });
  };
  const cambiarUso = (nombre: string, cambio: Pick<ManejoArmas, 'partida' | 'rotacion'>) => {
    if (manejo.data === undefined) return;
    guardar.mutate({ nombre, nuevo: { ...manejo.data, ...cambio } });
  };
  const cambiarMana = (id: string, lleva: boolean, brute: Manas) => {
    if (manejo.data === undefined) return;
    // Van todas las que no lleva, tambien las que no cabian: si no, al apagar una se
    // prenderia sola la siguiente.
    const activas = manasActivas({ ...brute, manejo: manejo.data });
    const apagadas = brute.skills.filter((s) => (s === id ? !lleva : !activas.includes(s)));
    guardar.mutate({ nombre: getSkill(id).name, nuevo: { ...manejo.data, apagadas } });
  };
  return {
    manejo: manejo.data,
    cambiar,
    cambiarMana,
    cambiarUso,
    fallo,
    olvidarFallo: () => setFallo(null),
    // `isError` se apaga mientras reintenta, y el boton desaparecia con el foco.
    fallaAlCargar: manejo.data === undefined && manejo.errorUpdateCount > 0,
    cargando: manejo.isFetching,
    reintentar: () => void manejo.refetch(),
  };
}

type Manejo = ReturnType<typeof useManejo>;

/** Un 5xx trae «Error interno», que no dice que hacer. */
const porQueNoGuardo = (error: Error): string =>
  error instanceof ApiError && error.status < 500 ? error.message : 'Inténtalo otra vez.';

/** La casilla de un arma suya, o de los punos. Va junto a la cartela, fuera de su region viva. */
export function LlevarArma({ id, manejo, cambiar }: Manejo & { id: string }) {
  if (manejo === undefined) return null;
  const esPunos = id === FISTS.id;
  const lleva = esPunos ? (manejo.punos ?? MANEJO_INICIAL.punos) : !manejo.enCasa.includes(id);
  return (
    <label className="ajuste llevar-arma">
      <input type="checkbox" checked={lleva} onChange={(e) => cambiar(id, e.target.checked)} />
      <span>
        <span>
          Llevar al combate<span className="solo-lector">: {getWeapon(id).name}</span>
        </span>
        {esPunos && !lleva && (
          <span className="llevar-porque">Ahora solo los usa si se queda sin arma.</span>
        )}
      </span>
    </label>
  );
}

const ROTACIONES: readonly { id: Rotacion; texto: string; frase: string }[] = [
  { id: 'nunca', texto: 'Nunca', frase: 'nunca cambia' },
  { id: 'aveces', texto: 'A veces', frase: 'cambia a veces' },
  { id: 'mucho', texto: 'Mucho', frase: 'cambia mucho' },
];

const comoEmpieza = (partida: string): string => {
  if (partida === 'azar') return 'Empieza con una al azar';
  if (partida === 'mejor') return 'Empieza con la mejor';
  if (partida === FISTS.id) return 'Empieza a puños';
  return `Empieza con ${getWeapon(partida).name}`;
};

/**
 * Con que empieza y cuanto cambia de arma, dicho en una frase que se abre para cambiarlo.
 * En su caja y sin dibujos: con ellos se confundia con la cuadricula de abajo. Los nombres de
 * las armas, solo al pedir una fija.
 * Con menos de dos piezas no hay entre que elegir, y no sale.
 */
export function ComoLasUsa({
  brute,
  manejo,
  cambiarUso,
}: Manejo & { brute: Pick<Brute, 'weapons'> }) {
  if (manejo === undefined || brute.weapons.length === 0) return null;
  const lleva = piezasDelCombate({ ...brute, manejo });
  // En el orden de la cuadricula, no en el que las gano.
  const piezas = [FISTS, ...WEAPONS].map((w) => w.id).filter((id) => lleva.includes(id));
  if (piezas.length < 2) return null;
  const elegida = manejo.partida ?? MANEJO_INICIAL.partida;
  // La que se acaba de dejar en casa ya no esta: en el combate seria la mejor.
  const partida = ['azar', 'mejor', ...piezas].includes(elegida) ? elegida : 'mejor';
  const rotacion = manejo.rotacion ?? MANEJO_INICIAL.rotacion;
  const fija = piezas.includes(partida);
  const empezar = (id: string) => cambiarUso('«Empieza con»', { partida: id });
  return (
    <details className="como-las-usa">
      <summary>
        <span>
          <strong>Cómo usa sus armas</strong>
          <span className="como-frase">
            {comoEmpieza(partida)} y {ROTACIONES.find((r) => r.id === rotacion)?.frase}
          </span>
        </span>
      </summary>
      <div className="como-opciones">
        <Tramo
          titulo="Empieza con"
          grupo="partida"
          opciones={[
            { id: 'azar', texto: 'Al azar' },
            { id: 'mejor', texto: 'La mejor' },
            { id: 'fija', texto: 'Una fija' },
          ]}
          elegida={fija ? 'fija' : partida}
          // Al pedir una fija queda puesta la primera arma: sin ninguna no habria nada que guardar.
          elegir={(id) =>
            empezar(id === 'fija' ? (piezas.find((p) => p !== FISTS.id) ?? 'mejor') : id)
          }
        />
        {fija && (
          <fieldset className="como-cual">
            <legend className="solo-lector">Con cuál empieza</legend>
            {piezas.map((id) => (
              <label key={id}>
                <input
                  type="radio"
                  name="pieza"
                  checked={partida === id}
                  onChange={() => empezar(id)}
                />
                {getWeapon(id).name}
              </label>
            ))}
          </fieldset>
        )}
        <Tramo
          titulo="Cambia de arma"
          grupo="rotacion"
          opciones={ROTACIONES}
          elegida={rotacion}
          elegir={(id) => cambiarUso('«Cambia de arma»', { rotacion: id })}
        />
        {rotacion !== 'nunca' && <p>Al cambiar, las largas y las pesadas quedan en el suelo.</p>}
      </div>
    </details>
  );
}

/** Tres opciones pegadas, todas del mismo ancho. */
function Tramo<T extends string>({
  titulo,
  grupo,
  opciones,
  elegida,
  elegir,
}: {
  titulo: string;
  grupo: string;
  opciones: readonly { id: T; texto: string }[];
  elegida: string;
  elegir: (id: T) => void;
}) {
  return (
    <fieldset>
      <legend>{titulo}</legend>
      <div className="como-tramo">
        {opciones.map((o) => (
          <label key={o.id}>
            <input
              type="radio"
              name={grupo}
              checked={elegida === o.id}
              onChange={() => elegir(o.id)}
            />
            {o.texto}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** La casilla de una mana suya. Con el cupo lleno no se prende otra: antes hay que apagar una. */
export function LlevarMana({
  id,
  brute,
  manejo,
  cambiarMana,
}: Manejo & { id: string; brute: Manas }) {
  if (manejo === undefined) return null;
  const activas = manasActivas({ ...brute, manejo });
  const lleva = activas.includes(id);
  const sinHueco = !lleva && activas.length >= cupoDeManas(brute.level);
  return (
    <label className="ajuste llevar-arma">
      <input
        type="checkbox"
        checked={lleva}
        disabled={sinHueco}
        onChange={(e) => cambiarMana(id, e.target.checked, brute)}
      />
      <span>
        <span>
          Llevar al combate<span className="solo-lector">: {getSkill(id).name}</span>
        </span>
        {sinHueco && (
          <span className="llevar-porque">
            Ya llevas {activas.length}. Apaga otra para prender esta.
          </span>
        )}
      </span>
    </label>
  );
}

/** Al pie, con la casilla: encima de la cuadricula, en el movil no se veia. */
export function FalloAlGuardar({ fallo }: Manejo) {
  if (fallo === null) return null;
  return (
    <p className="error fallo-manejo" role="alert">
      No se guardó el cambio de {fallo.nombre}. {porQueNoGuardo(fallo.error)}
    </p>
  );
}

/** Cuantas lleva, encima de la cuadricula. */
export function CuantasLleva({
  brute,
  de,
  manejo,
  fallaAlCargar,
  cargando,
  reintentar,
}: Manejo & { brute: Manas & Pick<Brute, 'weapons'>; de: 'armas' | 'manas' }) {
  const linea = useRef<HTMLParagraphElement>(null);
  const reintento = useRef(false);
  const cargado = manejo !== undefined;
  // El boton de reintentar se va al cargar: el foco pasa a lo que ha llegado.
  useEffect(() => {
    if (!cargado || !reintento.current) return;
    reintento.current = false;
    linea.current?.focus();
  }, [cargado]);

  const total = de === 'armas' ? brute.weapons.length : brute.skills.length;
  if (total === 0) return null;
  if (manejo === undefined) {
    if (!fallaAlCargar) return null;
    return (
      <div className="cuantas-lleva">
        <p role="alert">
          No se pudo cargar qué {de === 'armas' ? 'armas' : 'mañas'} lleva al combate.
        </p>
        {/* Sin `disabled` mientras pide: le quitaria el foco. */}
        <Boton
          onClick={() => {
            if (cargando) return;
            reintento.current = true;
            reintentar();
          }}
        >
          {cargando ? 'Cargando…' : 'Reintentar'}
        </Boton>
      </div>
    );
  }
  const lleva =
    de === 'armas'
      ? armasQueLleva({ ...brute, manejo }).length
      : manasActivas({ ...brute, manejo }).length;
  const ninguna = de === 'armas' ? 'No lleva ninguna: peleará a puños.' : 'No lleva ninguna.';
  const cupo = cupoDeManas(brute.level);
  return (
    <p className="cuantas-lleva" ref={linea} tabIndex={-1}>
      {/* Solo la cuenta se anuncia al cambiar: el cupo se repetia cada vez. */}
      <strong role="status">
        {lleva === 0
          ? ninguna
          : `Lleva ${lleva} de ${total} al combate${de === 'armas' && manejo.punos === true ? ', y los puños' : ''}.`}
      </strong>
      {de === 'manas' && ` Puede llevar hasta ${cupo}.`}
    </p>
  );
}
