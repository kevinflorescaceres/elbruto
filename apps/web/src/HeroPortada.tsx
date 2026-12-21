/**
 * El hero de quien llega: la plaza con una pelea en marcha y, pegado encima, el cartel de
 * papel con lo que es el juego y el formulario. Con nombre y sexo, el tuyo entra a pelear.
 */
import { useMemo, type ReactNode } from 'react';
import { createBrute, type Brute } from '@camorra/engine';
import type { BruteProfile } from '@camorra/shared';
import { armaVisible } from './art/parts.js';
import { CIELO } from './art/pelea.js';
import { type Contendiente, PeleaPortada } from './PeleaPortada.js';
import { FormularioCrear, type NuevoPeleon, SEXOS, useCandidatos } from './CrearPeleon.js';

/*
 * Los de la casa: sacados del motor como cualquier otro (la cara sale del nombre). No
 * existen en la base; si alguien crea uno con ese nombre y ese sexo, sera este. El, con
 * una banqueta: que se vea que no todo es a punos.
 */
const contendiente = (b: Brute | BruteProfile, nombre = b.name): Contendiente => ({
  appearance: b.appearance,
  slug: b.slug,
  nombre,
  weapon: armaVisible(b.weapons),
});
const ROSCA = contendiente(createBrute('Rosca la Brava', 'female'));
const MATIAS: Contendiente = {
  ...contendiente(createBrute('Matías Puñetas', 'male')),
  weapon: armaVisible(['banqueta']),
};
const POR_LLEGAR: Contendiente = {
  ...contendiente(createBrute('Nadie', 'male'), '¿Tú?'),
  sombra: true,
};

export function HeroPortada({
  titulo,
  bajada,
  aviso,
  nuevo,
  maestro,
  cargando,
}: {
  titulo: string;
  bajada: ReactNode;
  /** Sobre el enlace de reclutamiento: cargando, o que no vale. */
  aviso: string | null;
  nuevo: NuevoPeleon;
  maestro?: BruteProfile;
  /** Aun no se sabe quien recluta. */
  cargando: boolean;
}) {
  const candidatos = useCandidatos(nuevo);
  const i = SEXOS.findIndex((s) => s.valor === nuevo.gender);
  const { lados, pelean, descripcion } = useMemo((): {
    lados: readonly [Contendiente, Contendiente];
    pelean: boolean;
    descripcion: string;
  } => {
    const elegido = candidatos?.[i];
    const tuyo = elegido === undefined ? undefined : contendiente(elegido);
    if (maestro !== undefined || cargando) {
      const quien = maestro === undefined ? { ...POR_LLEGAR, nombre: '…' } : contendiente(maestro);
      const tu = tuyo ?? POR_LLEGAR;
      return {
        lados: [quien, tu],
        pelean: false,
        descripcion: `${maestro?.name ?? 'Alguien'} te espera en la plaza`,
      };
    }
    if (tuyo !== undefined)
      return {
        lados: [tuyo, MATIAS],
        pelean: true,
        descripcion: `${tuyo.nombre} y ${MATIAS.nombre} se pegan en la plaza`,
      };
    const [hombre, mujer] = candidatos ?? [];
    if (hombre !== undefined && mujer !== undefined)
      return {
        lados: [contendiente(hombre, 'Hombre'), contendiente(mujer, 'Mujer')],
        pelean: false,
        descripcion: `${hombre.name}, de hombre y de mujer`,
      };
    return {
      lados: [ROSCA, MATIAS],
      pelean: true,
      descripcion: `${ROSCA.nombre} y ${MATIAS.nombre} se pegan en la plaza`,
    };
  }, [candidatos, i, maestro, cargando]);

  return (
    <section className="hero" style={{ backgroundColor: CIELO }}>
      <PeleaPortada lados={lados} pelean={pelean} descripcion={descripcion} />
      <div className="hero-dentro">
        <div className="hero-cartel">
          <h1>{titulo}</h1>
          <p className="hero-bajada">{bajada}</p>
          <p className="hero-nota">
            Pelea solo contra otros peleones. Tú miras y, en cada nivel, eliges una mejora entre
            dos.
          </p>
          {aviso !== null && <p className="recluta-texto">{aviso}</p>}
          <FormularioCrear nuevo={nuevo} />
          <p className="hero-letra-chica">
            Gratis y sin registro. En beta: las reglas aún cambian.
          </p>
        </div>
      </div>
    </section>
  );
}
