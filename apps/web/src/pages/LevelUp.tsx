import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import {
  aguanteEnCombate,
  cupoDeManas,
  getPet,
  getSkill,
  getWeapon,
  manasActivas,
  type LevelUpOption,
} from '@camorra/engine';
import {
  cifraEnCombate,
  Confirmar,
  ESTADISTICAS,
  Pagina,
  QUE_HACE,
  TarjetaBoton,
  TusCifras,
} from '../ui.js';
import { armaVisible, Fighter } from '../art/Fighter.js';
import { Bicho } from '../art/Bicho.js';
import { Escenario } from '../Escenario.js';
import { useBrute } from '../hooks.js';
import { useManejo } from '../manejo.js';
import type { ArmaVista } from '../art/parts.js';
import { Esqueleto } from '../Esqueleto.js';
import { api, ApiError } from '../api.js';
import { describeSkill, describeWeapon } from '../skillText.js';

// Los mismos nombres que la ficha: antes era una copia aparte y podian divergir.
const STAT_NAMES: Record<string, string> = Object.fromEntries(
  ESTADISTICAS.map(([etiqueta, campo]) => [campo, etiqueta]),
);

/** Lo que mide el peleon en cada opcion; el bicho sale a la misma escala. */
const ALTO_FIGURA = 76;

interface Opcion {
  title: string;
  detail: string;
  /** Si es un arma, lo que hace falta para dibujarla en la mano. */
  arma?: ArmaVista;
  /** Si es un bicho, cual: se dibuja junto al peleon. */
  bicho?: string;
  /** Lo que conviene saber antes de quedarsela. */
  aviso?: string;
}

type Campo = (typeof ESTADISTICAS)[number][1];

/**
 * Las cifras de ahora, para ensenar cuanto cambia cada camino. El Aguante se
 * cuenta con los bichos pagados, como en la ficha: con un jabali, sumar Aguante
 * puede no dar vida.
 */
type Cifras = Record<Campo, number> & { pets: readonly string[] };

/** `prendidas`: las manas que lleva, si ya no le cabe otra. */
function describeOption(
  option: LevelUpOption,
  ahora: Cifras | undefined,
  prendidas: number | null,
): Opcion {
  switch (option.type) {
    case 'weapon': {
      const weapon = getWeapon(option.id);
      return {
        title: weapon.name,
        detail: describeWeapon(weapon),
        arma: { id: weapon.id, category: weapon.category, reach: weapon.reach },
      };
    }
    case 'skill': {
      const skill = getSkill(option.id);
      return {
        title: skill.name,
        detail: `Maña · ${describeSkill(skill)}`,
        ...(prendidas !== null && {
          aviso: `Ya llevas ${prendidas} mañas. Esta quedará apagada hasta que apagues otra en la armería.`,
        }),
      };
    }
    case 'pet': {
      const pet = getPet(option.id);
      // Lo que cuesta es lo que decide: sin esto se elegia a ciegas (COMBATE.md §4.8).
      const aguante = STAT_NAMES.endurance ?? 'Aguante';
      const coste =
        ahora === undefined
          ? `te quita ${pet.enduranceCost} de ${aguante}`
          : `${aguante} ${cifraEnCombate(ahora, 'endurance')} → ${aguanteEnCombate(ahora.endurance, [...ahora.pets, pet.id])}`;
      return {
        title: pet.name,
        detail: `Bicho · ${pet.hp} de vida · ${pet.damage} de daño · ${coste}`,
        bicho: pet.id,
      };
    }
    case 'stat': {
      const parts = Object.entries(option.gains).map(
        ([stat, amount]) => `+${amount} de ${STAT_NAMES[stat] ?? stat}`,
      );
      // "Reflejos 3 → 6": lo que se gana, contado contra lo que ya se tiene.
      const cambios = Object.entries(option.gains).map(([stat, amount]) => {
        const campo = stat as Campo;
        // Lo que hace va al lado: elegir entre Reflejos y Ritmo sin saberlo era a ciegas.
        const que = QUE_HACE[campo]?.corto;
        const cifra =
          ahora === undefined
            ? `+${amount} de ${STAT_NAMES[stat] ?? stat}`
            : `${STAT_NAMES[stat] ?? stat} ${cifraEnCombate(ahora, campo)} → ${despues(ahora, campo, amount)}`;
        return que === undefined ? cifra : `${cifra} (${que})`;
      });
      return { title: parts.join(' y '), detail: cambios.join(' · ') };
    }
  }
}

/** La cifra en combate tras sumar `amount` al campo. */
function despues(ahora: Cifras, campo: Campo, amount: number): number {
  return cifraEnCombate({ ...ahora, [campo]: ahora[campo] + amount }, campo);
}

export function LevelUpPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Tras elegir ya no hay mejora pendiente: la consulta se apaga para que quitarla de
  // la cache no la vuelva a pedir (el servidor respondia 404) mientras se sale.
  const [elegido, setElegido] = useState(false);
  const pending = useQuery({
    queryKey: ['level-up', slug],
    queryFn: () => api.levelUp(slug),
    enabled: !elegido,
  });
  const brute = useBrute(slug);
  const { manejo } = useManejo(slug, true);
  // La opcion bajo el puntero o el foco: si es un arma, el peleon se la prueba.
  const [probando, setProbando] = useState<number | null>(null);
  // Tocar una opcion la elige; quedarsela es otro gesto (Confirmar).
  const [elegida, setElegida] = useState<0 | 1 | null>(null);

  const choose = useMutation({
    mutationFn: (index: 0 | 1) => api.chooseLevelUp(slug, index),
    onSuccess: async () => {
      setElegido(true);
      await queryClient.invalidateQueries({ queryKey: ['brute', slug] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.removeQueries({ queryKey: ['level-up', slug] });
      await navigate(`/b/${slug}`);
    },
  });

  // 404 o 403: no hay mejora pendiente (o no es tuyo); lo demas es un fallo y hay que decirlo.
  if (pending.error) {
    const nada = pending.error instanceof ApiError && [403, 404].includes(pending.error.status);
    return (
      <Pagina>
        <h1>{nada ? 'Nada que elegir' : 'No se ha podido cargar la mejora'}</h1>
        {!nada && <p className="apagado">Revisa la conexión y vuelve a probar.</p>}
        <Link to={`/b/${slug}`}>Volver a la ficha</Link>
      </Pagina>
    );
  }
  if (pending.isPending)
    return (
      <Pagina esperando>
        <Esqueleto forma="lista" />
      </Pagina>
    );

  const b = brute.data;
  const cupo = cupoDeManas(pending.data.level);
  // Mientras carga el ajuste, o si falla, cuentan las que irian prendidas sin el.
  const activas =
    b === undefined
      ? 0
      : manasActivas({ ...b, level: pending.data.level, ...(manejo && { manejo }) }).length;
  const opciones = pending.data.options.map((o) =>
    describeOption(o, b, activas >= cupo ? activas : null),
  );
  const enLaMano =
    (probando === null ? undefined : opciones[probando]?.arma) ??
    (elegida === null ? undefined : opciones[elegida]?.arma) ??
    (b && armaVisible(b.weapons));

  return (
    <Pagina volver={b === undefined ? undefined : { a: `/b/${slug}`, texto: b.name }}>
      <section className="subida">
        <div className="subida-cabecera">
          {b !== undefined && (
            <Escenario
              className="subida-escena"
              alto={140}
              // Ha subido de nivel: la sonrisa de la victoria, no la cara de espera.
              figuras={[
                { appearance: b.appearance, slug: b.slug, weapon: enLaMano, expresion: 'alegria' },
              ]}
            />
          )}
          {/* El cartel cuelga sobre el escenario, como los rotulos del combate. */}
          <h1 className="cartel subida-titulo">Nivel {pending.data.level}</h1>
        </div>
        <div className="subida-opciones">
          <p className="subida-voz">Dos caminos. Uno se queda por el camino.</p>
          {b !== undefined && <TusCifras brute={b} />}
          <div className="rejilla">
            {opciones.map(({ title, detail, arma, bicho, aviso }, index) => (
              <TarjetaBoton
                key={index}
                disabled={choose.isPending}
                seleccionada={elegida === index}
                onClick={() => setElegida(index as 0 | 1)}
                alPasar={(dentro) =>
                  setProbando((actual) => (dentro ? index : actual === index ? null : actual))
                }
              >
                <span className="opcion">
                  {/* Tu peleon en todas: con el arma nueva en la mano, o como esta. Si
                      solo la tuviera el arma, tiraria de la vista mas que la otra. */}
                  {b !== undefined && (
                    <span className="opcion-figura" aria-hidden>
                      {/* El bicho, detras de su dueno y a su escala, como en el combate:
                          antes se compraba sin haberlo visto nunca. */}
                      {bicho !== undefined && <Bicho id={bicho} escala={ALTO_FIGURA / 136} />}
                      <Fighter
                        appearance={b.appearance}
                        slug={b.slug}
                        weapon={arma ?? armaVisible(b.weapons)}
                        height={ALTO_FIGURA}
                      />
                    </span>
                  )}
                  <span className="opcion-texto">
                    <strong className="opcion-titulo">{title}</strong>
                    <span className="apagado">{detail}</span>
                    {aviso !== undefined && <strong className="opcion-aviso">{aviso}</strong>}
                  </span>
                </span>
              </TarjetaBoton>
            ))}
          </div>
          {choose.error && (
            <p className="error" role="alert">
              {choose.error instanceof ApiError
                ? choose.error.message
                : 'No se ha podido guardar. Revisa la conexión y vuelve a probar.'}
            </p>
          )}
          {elegida !== null && (
            <Confirmar disabled={choose.isPending} onClick={() => choose.mutate(elegida)}>
              {choose.isPending ? 'Guardando…' : `Quedarme con ${opciones[elegida]?.title ?? ''}`}
            </Confirmar>
          )}
        </div>
      </section>
    </Pagina>
  );
}
