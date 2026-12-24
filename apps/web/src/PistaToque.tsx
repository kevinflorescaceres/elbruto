import { useId, type ReactNode } from 'react';

/**
 * Un sello o un icono que se explica al tocarlo: lo que hace `title` con el raton, tambien
 * con el dedo. Es un popover del navegador, sin estado ni peticiones. No va dentro de un
 * enlace ni de otro boton: ahi el toque ya hace otra cosa.
 */
export function PistaToque({
  texto,
  children,
  tabIndex,
}: {
  texto: string;
  children: ReactNode;
  tabIndex?: number | undefined;
}) {
  const id = useId();
  return (
    <>
      <button
        type="button"
        className="toca-pista"
        popoverTarget={id}
        title={texto}
        aria-label={texto}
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
