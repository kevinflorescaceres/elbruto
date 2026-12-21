/**
 * Manejo de armas: cuales lleva al combate. Solo para el dueno, en la armeria.
 */
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { armasQueLleva, getWeapon, type ManejoArmas } from '@camorra/engine';
import { api, ApiError } from './api.js';
import { Boton } from './ui.js';

export function useManejo(slug: string, activo: boolean) {
  const queryClient = useQueryClient();
  const clave = ['manejo', slug];
  const manejo = useQuery({
    queryKey: clave,
    queryFn: () => api.manejo(slug),
    enabled: activo,
  });
  // Aparte de la mutacion y con su arma: el fallo puede llegar con otra ya elegida.
  const [fallo, setFallo] = useState<{ id: string; error: Error } | null>(null);
  // Con otro cambio en cola, lo que diga el servidor de este ya esta viejo.
  const esElUltimo = () => queryClient.isMutating({ mutationKey: clave }) === 1;
  // Lo ultimo que dio por bueno el servidor: a esto se vuelve, que releer tambien puede fallar.
  const confirmado = useRef<ManejoArmas>(undefined);
  const guardar = useMutation({
    mutationKey: clave,
    mutationFn: ({ nuevo }: { id: string; nuevo: ManejoArmas }) => api.guardarManejo(slug, nuevo),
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
    onError: async (error, { id }) => {
      setFallo({ id, error });
      if (!esElUltimo()) return;
      queryClient.setQueryData(clave, confirmado.current);
      await queryClient.invalidateQueries({ queryKey: clave });
    },
  });
  const cambiar = (id: string, lleva: boolean) => {
    if (manejo.data === undefined) return;
    const otras = manejo.data.enCasa.filter((otra) => otra !== id);
    guardar.mutate({ id, nuevo: { ...manejo.data, enCasa: lleva ? otras : [...otras, id] } });
  };
  return {
    manejo: manejo.data,
    cambiar,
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

/** La casilla de un arma suya. Va junto a la cartela, fuera de su region viva. */
export function LlevarArma({ id, manejo, cambiar }: Manejo & { id: string }) {
  if (manejo === undefined) return null;
  return (
    <label className="ajuste llevar-arma">
      <input
        type="checkbox"
        checked={!manejo.enCasa.includes(id)}
        onChange={(e) => cambiar(id, e.target.checked)}
      />
      <span>
        <span>
          Llevar al combate<span className="solo-lector">: {getWeapon(id).name}</span>
        </span>
      </span>
    </label>
  );
}

/** Al pie, con la casilla: encima de la cuadricula, en el movil no se veia. */
export function FalloAlGuardar({ fallo }: Manejo) {
  if (fallo === null) return null;
  return (
    <p className="error fallo-manejo" role="alert">
      No se guardó el cambio de {getWeapon(fallo.id).name}. {porQueNoGuardo(fallo.error)}
    </p>
  );
}

/** Cuantas lleva, encima de la cuadricula. Dice tambien donde se cambia. */
export function CuantasLleva({
  weapons,
  manejo,
  fallaAlCargar,
  cargando,
  reintentar,
}: Manejo & { weapons: string[] }) {
  const linea = useRef<HTMLParagraphElement>(null);
  const reintento = useRef(false);
  const cargado = manejo !== undefined;
  // El boton de reintentar se va al cargar: el foco pasa a lo que ha llegado.
  useEffect(() => {
    if (!cargado || !reintento.current) return;
    reintento.current = false;
    linea.current?.focus();
  }, [cargado]);

  if (weapons.length === 0) return null;
  if (manejo === undefined) {
    if (!fallaAlCargar) return null;
    return (
      <div className="cuantas-lleva">
        <p role="alert">No se pudo cargar qué armas lleva al combate.</p>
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
  const lleva = armasQueLleva({ weapons, manejo }).length;
  return (
    <p className="cuantas-lleva" ref={linea} tabIndex={-1}>
      {/* Solo la cuenta se anuncia al cambiar: la instruccion se repetia cada vez. */}
      <strong role="status">
        {lleva === 0
          ? 'No lleva ninguna: peleará a puños.'
          : `Lleva ${lleva} de ${weapons.length} al combate.`}
      </strong>{' '}
      Toca un arma y marca abajo si la lleva.
    </p>
  );
}
