import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { cupoDeManas, dejarManas, getSkill, type Brute } from '@camorra/engine';
import type { BruteProfile } from '@camorra/shared';
import { api, ApiError } from './api.js';
import { describeSkill } from './skillText.js';
import { cifraEnCombate, Confirmar, ESTADISTICAS, TarjetaBoton } from './ui.js';

const lista = new Intl.ListFormat('es', { type: 'conjunction' });

/**
 * La eleccion unica de quien tenia mas manas de las que caben desde el motor 9: cuales se
 * quedan. Por las demas gana puntos, que reparte el motor: aqui solo se ensenan.
 */
export function DejarManas({ brute }: { brute: BruteProfile }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [quedan, setQuedan] = useState<string[]>([]);
  const cupo = cupoDeManas(brute.level);
  const sobran = brute.skills.length - cupo;

  const guardar = useMutation({
    mutationFn: () => api.dejarManas(brute.slug, quedan),
    onSuccess: async (res) => {
      queryClient.removeQueries({ queryKey: ['manejo', brute.slug] });
      await queryClient.invalidateQueries({ queryKey: ['brute', brute.slug] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      // Si detras habia una mejora, esta misma pagina la ensena.
      if (res.brute.pendingLevelUp) {
        await queryClient.invalidateQueries({ queryKey: ['level-up', brute.slug] });
        return;
      }
      await navigate(`/b/${brute.slug}`);
      queryClient.removeQueries({ queryKey: ['level-up', brute.slug] });
    },
  });

  // Los puntos no dependen de cuales deje: se ven desde el principio.
  const luego = dejarManas(brute as Brute, brute.skills.slice(0, cupo));
  const suben =
    luego === null
      ? []
      : ESTADISTICAS.filter(([, campo]) => luego[campo] > brute[campo]).map(
          ([etiqueta, campo]) =>
            [etiqueta, cifraEnCombate(brute, campo), cifraEnCombate(luego, campo)] as const,
        );
  const faltan = cupo - quedan.length;
  const seVan = brute.skills.filter((id) => !quedan.includes(id)).map((id) => getSkill(id).name);

  return (
    <>
      <h2 id="elige-manas">Elige las {cupo} mañas que se quedan</h2>
      <p>
        {brute.name} tiene {brute.skills.length} mañas y ahora caben {cupo}.{' '}
        {sobran === 1 ? 'La que dejes se pierde' : `Las ${sobran} que dejes se pierden`} para
        siempre, y a cambio ganas {sobran * 3} puntos:
      </p>
      <ul className="dejar-suben">
        {suben.map(([etiqueta, antes, despues]) => (
          <li key={etiqueta}>
            {etiqueta}{' '}
            <b>
              {antes} → {despues}
            </b>
          </li>
        ))}
      </ul>
      <div className="rejilla" role="group" aria-labelledby="elige-manas">
        {brute.skills.map((id) => {
          const puesta = quedan.includes(id);
          return (
            <TarjetaBoton
              key={id}
              disabled={guardar.isPending}
              seleccionada={puesta}
              bloqueada={!puesta && faltan === 0}
              onClick={() => setQuedan(puesta ? quedan.filter((q) => q !== id) : [...quedan, id])}
            >
              <span className="opcion-texto">
                <strong className="opcion-titulo">{getSkill(id).name}</strong>
                <span className="apagado">{describeSkill(getSkill(id))}</span>
              </span>
            </TarjetaBoton>
          );
        })}
      </div>
      {guardar.error && (
        <p className="error" role="alert">
          {guardar.error instanceof ApiError
            ? guardar.error.message
            : 'No se ha podido guardar. Revisa la conexión y vuelve a probar.'}
        </p>
      )}
      <Confirmar
        disabled={faltan > 0 || guardar.isPending}
        falta={
          faltan > 0
            ? `${faltan === 1 ? 'Falta' : 'Faltan'} ${faltan} por elegir.`
            : `Se ${sobran === 1 ? 'va' : 'van'} ${lista.format(seVan)}.`
        }
        onClick={() => guardar.mutate()}
      >
        {guardar.isPending ? 'Guardando…' : `Quedarme con estas ${cupo}`}
      </Confirmar>
    </>
  );
}
