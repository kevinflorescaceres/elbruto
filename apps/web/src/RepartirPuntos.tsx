import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Stat } from '@camorra/engine';
import type { BruteProfile } from '@camorra/shared';
import { api, ApiError } from './api.js';
import { Modal } from './Modal.js';
import { Boton, cifraEnCombate, cuenta, ESTADISTICAS, QUE_HACE } from './ui.js';

const NADA: Record<Stat, number> = { endurance: 0, strength: 0, agility: 0, speed: 0 };

/**
 * Los puntos de las armas que ya tenia al salir el motor 9: su dueno los reparte una vez,
 * como quiera. No le impide pelear, asi que es un aviso y no una pantalla. Sale en la ficha, en
 * su tarjeta y al elegir rival: solo en la ficha, muchos no lo veian.
 */
export function RepartirPuntos({ brute: b }: { brute: BruteProfile }) {
  const queryClient = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const [reparto, setReparto] = useState(NADA);
  const total = b.puntosPorRepartir;
  const quedan = total - ESTADISTICAS.reduce((suma, [, campo]) => suma + reparto[campo], 0);

  const guardar = useMutation({
    mutationFn: () => api.repartirPuntos(b.slug, reparto),
    onSuccess: async ({ brute }) => {
      setAbierto(false);
      queryClient.setQueryData(['brute', b.slug], brute);
      await queryClient.invalidateQueries({ queryKey: ['brute', b.slug] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
    },
  });
  const poner = (campo: Stat, cuantos: number) =>
    setReparto((antes) => ({ ...antes, [campo]: antes[campo] + cuantos }));

  return (
    <div className="repartir-aviso">
      <p>
        <span className="repartir-marca" aria-hidden="true">
          !
        </span>
        <span>
          {total === 1 ? 'Falta' : 'Faltan'} <strong>{cuenta(total, 'punto', 'puntos')}</strong> por
          repartir
        </span>
      </p>
      <Boton onClick={() => setAbierto(true)}>
        Repartir<span className="solo-lector"> los puntos de {b.name}</span>
      </Boton>
      <Modal
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo="Repartir puntos"
        bajada={`${cuenta(total, 'punto', 'puntos')} de las armas que ya tenías. Se reparten una sola vez.`}
        className="modal-hoja"
        pie={
          <>
            <p role="status" className="repartir-quedan">
              {quedan > 0
                ? `${quedan === 1 ? 'Queda' : 'Quedan'} ${quedan} por repartir.`
                : 'Listo, están todos.'}
            </p>
            <Boton
              tipo="principal"
              disabled={quedan > 0 || guardar.isPending}
              onClick={() => guardar.mutate()}
            >
              {guardar.isPending ? 'Guardando…' : 'Guardar'}
            </Boton>
          </>
        }
      >
        <ul className="repartir">
          {ESTADISTICAS.map(([etiqueta, campo]) => {
            const luego = { ...b, [campo]: b[campo] + reparto[campo] };
            return (
              <li key={campo}>
                <span className="repartir-que">
                  <strong>{etiqueta}</strong>
                  <span className="apagado">{QUE_HACE[campo].corto}</span>
                </span>
                {/* aria-disabled y no disabled: al llegar al tope, el foco se perdia. */}
                <button
                  type="button"
                  className="boton repartir-paso"
                  aria-label={`Quitar 1 de ${etiqueta}`}
                  aria-disabled={reparto[campo] === 0 || guardar.isPending}
                  onClick={() => {
                    if (reparto[campo] > 0 && !guardar.isPending) poner(campo, -1);
                  }}
                >
                  −
                </button>
                <output
                  className={reparto[campo] > 0 ? 'repartir-cifra sube' : 'repartir-cifra'}
                  aria-label={etiqueta}
                >
                  {cifraEnCombate(luego, campo)}
                </output>
                <button
                  type="button"
                  className="boton repartir-paso"
                  aria-label={`Sumar 1 a ${etiqueta}`}
                  aria-disabled={quedan === 0 || guardar.isPending}
                  onClick={() => {
                    if (quedan > 0 && !guardar.isPending) poner(campo, 1);
                  }}
                >
                  +
                </button>
              </li>
            );
          })}
        </ul>
        {guardar.error && (
          <p className="error" role="alert">
            {guardar.error instanceof ApiError
              ? guardar.error.message
              : 'No se ha podido guardar. Revisa la conexión y vuelve a probar.'}
          </p>
        )}
      </Modal>
    </div>
  );
}
