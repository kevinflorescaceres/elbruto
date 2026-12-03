import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { campoDeApariencia, OUTFIT_DE_SIEMPRE } from '@camorra/engine';
import type { BruteProfile } from '@camorra/shared';
import { armaVisible, Fighter } from './art/Fighter.js';
import { ATUENDOS } from './art/parts.js';
import { Boton, TarjetaBoton, Tarjeta } from './ui.js';
import { api } from './api.js';

const ALTO_FIGURA = 110;

/**
 * La eleccion unica de un peleon creado antes de los atuendos: estrenar el que
 * le sale del nombre o seguir con el jubón. Se elige y se confirma, como una
 * mejora, porque no tiene vuelta atras. Solo la ve su dueno.
 */
export function EstrenarRopa({ brute: b }: { brute: BruteProfile }) {
  const queryClient = useQueryClient();
  const [elegida, setElegida] = useState<'old' | 'new' | null>(null);
  const choose = useMutation({
    mutationFn: (keep: 'old' | 'new') => api.chooseOutfit(b.slug, keep),
    onSuccess: async ({ brute }) => {
      queryClient.setQueryData(['brute', b.slug], brute);
      await queryClient.invalidateQueries({ queryKey: ['me'] });
    },
  });

  const nuevo = ATUENDOS[campoDeApariencia(b.slug, 'outfit') % ATUENDOS.length];
  const jubon = ATUENDOS[OUTFIT_DE_SIEMPRE];
  if (nuevo === undefined || jubon === undefined) return null;

  const opciones = [
    {
      keep: 'new' as const,
      titulo: `Estrenar ${nuevo.conArticulo}`,
      detalle: 'Lo que le sale del nombre.',
      confirmar: `Quedarme con ${nuevo.conArticulo}`,
      appearance: b.appearance,
    },
    {
      keep: 'old' as const,
      titulo: `Seguir con ${jubon.conArticulo}`,
      detalle: 'Como ha peleado hasta hoy.',
      confirmar: `Quedarme con ${jubon.conArticulo}`,
      appearance: { ...b.appearance, outfit: OUTFIT_DE_SIEMPRE },
    },
  ];
  const confirmar = opciones.find((o) => o.keep === elegida);
  // «le tocan los tirantes, puede estrenarlos»: concuerda con el articulo.
  const plural = nuevo.conArticulo.startsWith('los ');

  return (
    <Tarjeta className="estrenar-ropa">
      <h3>Ropa nueva</h3>
      <p className="apagado">
        Ahora cada peleón viste según su nombre, y a {b.name} le {plural ? 'tocan' : 'toca'}{' '}
        {nuevo.conArticulo}. Puede {plural ? 'estrenarlos' : 'estrenarlo'} o seguir como hasta hoy.
        Se elige una sola vez.
      </p>
      <div className="rejilla">
        {opciones.map((o) => (
          <TarjetaBoton
            key={o.keep}
            disabled={choose.isPending}
            seleccionada={elegida === o.keep}
            onClick={() => setElegida(o.keep)}
          >
            <span className="opcion">
              <span className="opcion-figura" aria-hidden>
                <Fighter
                  appearance={o.appearance}
                  slug={b.slug}
                  weapon={armaVisible(b.weapons)}
                  height={ALTO_FIGURA}
                />
              </span>
              <span className="opcion-texto">
                <strong className="opcion-titulo">{o.titulo}</strong>
                <span className="apagado">{o.detalle}</span>
              </span>
            </span>
          </TarjetaBoton>
        ))}
      </div>
      {choose.isError && (
        <p role="alert">No se ha podido guardar: {choose.error.message}. Prueba otra vez.</p>
      )}
      {confirmar !== undefined && (
        // Un boton y no la barra de `Confirmar`: esa va pegada al pie de la pagina
        // de mejora, y dentro de una tarjeta dejaba una franja colgando.
        <div className="fila estrenar-ropa-confirmar">
          <Boton
            tipo="principal"
            disabled={choose.isPending}
            onClick={() => choose.mutate(confirmar.keep)}
          >
            {choose.isPending ? 'Guardando…' : confirmar.confirmar}
          </Boton>
        </div>
      )}
    </Tarjeta>
  );
}
