import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { campoDeApariencia, OUTFIT_DE_SIEMPRE } from '@camorra/engine';
import type { BruteProfile } from '@camorra/shared';
import { armaVisible, Fighter } from './art/Fighter.js';
import { ATUENDOS } from './art/parts.js';
import { Boton, TarjetaBoton, Tarjeta } from './ui.js';
import { api } from './api.js';

const ALTO_FIGURA = 110;
const HOLGURA = 16;
/** Sin cambios de alto durante este rato, la ficha ya se ha asentado. */
const CALMA_MS = 150;
/** Si nunca se asienta (un lienzo que no carga), se baja igual pasado esto. */
const TOPE_MS = 2000;

/**
 * Lo que tapa por arriba un elemento pegado: su alto si esta pegado y cae en la misma
 * columna que la tarjeta (en escritorio el escenario va en la otra y no tapa nada).
 */
function alto(pegado: Element | null, caja: DOMRect): number {
  if (pegado === null || getComputedStyle(pegado).position !== 'sticky') return 0;
  const r = pegado.getBoundingClientRect();
  return r.left < caja.right && caja.left < r.right ? r.height : 0;
}

/**
 * Trae la tarjeta a la vista y le pasa el foco al titulo. La barra y, en el movil, el
 * escenario van pegados arriba (salvo con el movil apaisado) y la taparian: se baja
 * hasta justo debajo de ellos.
 */
function llevarHasta(titulo: HTMLElement) {
  titulo.focus({ preventScroll: true });
  const tarjeta = titulo.closest('.estrenar-ropa');
  if (tarjeta === null) return;
  const caja = tarjeta.getBoundingClientRect();
  const tapa =
    alto(document.querySelector('.barra-superior'), caja) +
    alto(document.querySelector('.escena-pegada'), caja);
  const arriba = tapa + HOLGURA;
  if (caja.top >= arriba && caja.bottom <= window.innerHeight) return;
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({
    top: window.scrollY + caja.top - arriba,
    behavior: quieto ? 'auto' : 'smooth',
  });
}

/**
 * La eleccion unica de un peleon creado antes de los atuendos: estrenar el que
 * le sale del nombre o seguir con el jubón. Se elige y se confirma, como una
 * mejora, porque no tiene vuelta atras. Solo la ve su dueno.
 */
export function EstrenarRopa({ brute: b }: { brute: BruteProfile }) {
  const queryClient = useQueryClient();
  const [elegida, setElegida] = useState<'old' | 'new' | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  // Con la eleccion pendiente, la ficha lleva hasta aqui al entrar. Se espera a que
  // deje de cambiar de alto (la letra y el escenario cargan despues): un
  // desplazamiento suave a medias se cortaba y se quedaba corto. Si para entonces
  // ya se ha movido la pagina, no se le quita.
  useEffect(() => {
    const el = titulo.current;
    if (el === null) return;
    const desde = window.scrollY;
    let calma: number | undefined;
    const ir = () => {
      terminar();
      if (window.scrollY === desde) llevarHasta(el);
    };
    const observador = new ResizeObserver(() => {
      window.clearTimeout(calma);
      calma = window.setTimeout(ir, CALMA_MS);
    });
    const tope = window.setTimeout(ir, TOPE_MS);
    const terminar = () => {
      observador.disconnect();
      window.clearTimeout(calma);
      window.clearTimeout(tope);
    };
    observador.observe(el.closest('.ficha-dos') ?? document.body);
    return terminar;
  }, []);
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
      <h3 ref={titulo} tabIndex={-1}>
        Ropa nueva
      </h3>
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
