import { useId, type ReactNode } from 'react';

interface Base {
  texto: string;
  tabIndex?: number | undefined;
}

/**
 * Un sello, una cifra o un icono que se explica al tocarlo: lo que hace `title` con el
 * raton, tambien con el dedo. Es un popover del navegador, sin estado ni peticiones. No va
 * dentro de un enlace, un `<label>` ni otro boton: ahi el toque ya hace otra cosa.
 *
 * `describe`: lo que se ve ya es un buen nombre («Fuerza 14»); el texto va de descripcion.
 */
export function PistaToque({
  texto,
  children,
  tabIndex,
  describe = false,
}: Base & { children: ReactNode; describe?: boolean }) {
  return (
    <Pista
      className="toca-pista"
      texto={texto}
      nombre={describe ? undefined : texto}
      tabIndex={tabIndex}
    >
      {children}
    </Pista>
  );
}

/** Un «?» junto a lo que explica, para una frase. Varias reglas van en un modal. */
export function Ayuda({ nombre, texto, tabIndex }: Base & { nombre: string }) {
  return (
    <Pista className="ayuda-abrir en-papel" texto={texto} nombre={nombre} tabIndex={tabIndex} />
  );
}

function Pista({
  className,
  texto,
  nombre,
  tabIndex,
  children,
}: Base & { className: string; nombre: string | undefined; children?: ReactNode }) {
  const id = useId();
  return (
    <>
      <button
        type="button"
        className={className}
        popoverTarget={id}
        title={texto}
        aria-label={nombre}
        aria-describedby={nombre === texto ? undefined : id}
        tabIndex={tabIndex}
      >
        {children}
      </button>
      {/* Pegado al boton: el CSS lo ancla con `:has(+ :popover-open)`. */}
      <span id={id} popover="auto" className="pista-toque">
        {texto}
      </span>
    </>
  );
}
