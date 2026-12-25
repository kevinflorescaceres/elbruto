/**
 * El escenario del combate en pequeno: fondo hondo, trazo de tinta y una franja
 * de suelo donde se plantan los peleones, cada uno con su nombre en un cartel.
 * Lo usan la portada, la subida de nivel y las paginas de "aqui no hay nadie":
 * antes solo existia en la portada, con su propio marcado.
 */
import type { ReactNode } from 'react';
import { createBrute, type Appearance } from '@camorra/engine';
import { Fighter } from './art/Fighter.js';
import type { ArmaVista, Expresion } from './art/parts.js';

export interface Figura {
  appearance: Appearance;
  slug: string;
  weapon?: ArmaVista;
  /** Sin nombre no hay cartel. */
  nombre?: string;
  expresion?: Expresion;
  /** Solo la silueta: todavia no es nadie. */
  sombra?: boolean;
}

/** Con una elegida: esa va al centro y la otra se desvanece. */
function lugar(i: number, elegida: number | null | undefined): string {
  const lado = i === 1 ? 'rival' : '';
  if (elegida == null) return lado;
  return `${lado} ${i === elegida ? 'elegida' : 'fuera'}`;
}

export function Escenario({
  figuras,
  alto = 150,
  className,
  elegida,
  alTocar,
}: {
  figuras: Figura[];
  alto?: number;
  className?: string;
  /** Cual de las dos se ha elegido. Solo con la clase `escena-crear`. */
  elegida?: number | null;
  /** Tocar una figura. Un atajo: lo mismo tiene que poder hacerse con un control de verdad. */
  alTocar?: (i: number) => void;
}) {
  return (
    // Decorativo: quien sale ya esta dicho en el texto de la pagina.
    <div className={className === undefined ? 'escenario' : `escenario ${className}`} aria-hidden>
      {figuras.map((f, i) => (
        // El segundo mira hacia el primero. Solo la figura: el cartel se lee igual.
        // La clave es el sitio: al crear, el hombre y la mujer comparten slug, y al
        // cambiar de nombre la figura tiene que ser la misma para poder deslizarse.
        <figure key={i} className={lugar(i, elegida)} onClick={alTocar && (() => alTocar(i))}>
          <div className={f.sombra === true ? 'escenario-figura sombra' : 'escenario-figura'}>
            <Fighter
              appearance={f.appearance}
              slug={f.slug}
              weapon={f.weapon}
              height={alto}
              expresion={f.expresion}
            />
          </div>
          {f.nombre !== undefined && <figcaption className="cartel">{f.nombre}</figcaption>}
        </figure>
      ))}
    </div>
  );
}

/*
 * Para las paginas donde no hay nadie: en el escenario esta Nadie, un peleon
 * sacado del motor como cualquier otro (la cara sale del nombre). La pagina dice
 * que no hay nadie, y ahi lo tienes.
 */
const NADIE = createBrute('Nadie');

export function NadieAqui({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="nadie">
      <Escenario
        className="nadie-escena"
        alto={110}
        figuras={[{ appearance: NADIE.appearance, slug: NADIE.slug, nombre: NADIE.name }]}
      />
      <div>
        <h1>{titulo}</h1>
        {children}
      </div>
    </section>
  );
}
