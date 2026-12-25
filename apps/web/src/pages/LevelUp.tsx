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
  maxHpFor,
  puntosDeArma,
  type LevelUpOption,
  type Stat,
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
import type { BruteProfile, LevelUpBody } from '@camorra/shared';
import { Arma } from '../art/Arma.js';
import { armaVisible, Fighter } from '../art/Fighter.js';
import { Bicho } from '../art/Bicho.js';
import { DejarManas } from '../DejarManas.js';
import { EligePunto } from '../EligePunto.js';
import { Escenario } from '../Escenario.js';
import { useBrute } from '../hooks.js';
import { useManejo } from '../manejo.js';
import type { ArmaVista } from '../art/parts.js';
import { Esqueleto } from '../Esqueleto.js';
import { api, ApiError } from '../api.js';
import { describeSkill, describeWeapon, puntoDe } from '../skillText.js';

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
type Indice = 0 | 1;

/**
 * Las cifras de ahora, para ensenar cuanto cambia cada camino. El Aguante se
 * cuenta con los bichos pagados, como en la ficha: con un jabali, sumar Aguante
 * puede no dar vida.
 */
type Cifras = Record<Campo, number> & { pets: readonly string[]; weapons: string[] };

/**
 * Las cifras con esa arma ya puesta, y sus puntos si ya se sabe donde van: la mejora de al
 * lado se cuenta desde ahi. Vale tambien para la recibida, que ya la lleva sin ellos.
 */
function conArma<T extends Cifras>(ahora: T, id: string, punto: Stat | null): T {
  const otras = ahora.weapons.filter((w) => w !== id);
  const luego = { ...ahora, weapons: [...otras, id] };
  if (punto === null) return luego;
  return { ...luego, [punto]: ahora[punto] + puntosDeArma({ weapons: otras }) };
}

/** `prendidas`: las manas que lleva, si ya no le cabe otra. */
function describeOption(
  option: LevelUpOption,
  ahora: Cifras | undefined,
  prendidas: number | null,
): Opcion {
  switch (option.type) {
    case 'weapon': {
      const weapon = getWeapon(option.id);
      const punto = ahora === undefined ? '' : ` · ${puntoDe(ahora.weapons)}`;
      return {
        title: weapon.name,
        detail: `${describeWeapon(weapon)}${punto}`,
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
  // El arma bajo el puntero o el foco: el peleon se la prueba.
  const [probando, setProbando] = useState<ArmaVista | null>(null);
  // Tocar una opcion la elige; quedarsela es otro gesto (Confirmar).
  const [elegida, setElegida] = useState<Indice | null>(null);
  const [armaElegida, setArmaElegida] = useState<Indice | null>(null);
  // Que suben el arma aparte (niveles 3 y 5) y la mejora, si es un arma.
  const [puntoArma, setPuntoArma] = useState<Stat | null>(null);
  const [puntoMejora, setPuntoMejora] = useState<Stat | null>(null);

  const choose = useMutation({
    mutationFn: (eleccion: LevelUpBody) => api.chooseLevelUp(slug, eleccion),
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
  if ('dejarManas' in pending.data) {
    if (b === undefined)
      return (
        <Pagina esperando>
          <Esqueleto forma="lista" />
        </Pagina>
      );
    return (
      <Pagina volver={{ a: `/b/${slug}`, texto: b.name }}>
        <section className="subida">
          <div className="subida-cabecera">
            <Escenario
              className="subida-escena"
              alto={140}
              figuras={[{ appearance: b.appearance, slug: b.slug, weapon: armaVisible(b.weapons) }]}
            />
            <h1 className="cartel subida-titulo">Tus mañas</h1>
          </div>
          <div className="subida-opciones">
            <DejarManas brute={b} />
          </div>
        </section>
      </Pagina>
    );
  }
  const { level, armas, recibida } = pending.data;
  const cupo = cupoDeManas(level);
  // Mientras carga el ajuste, o si falla, cuentan las que irian prendidas sin el.
  const activas =
    b === undefined ? 0 : manasActivas({ ...b, level, ...(manejo && { manejo }) }).length;

  const deArmas = armas.map((id) => describeOption({ type: 'weapon', id }, b, null));
  // La mejora se cuenta con el arma ya puesta. Sin elegirla todavia, solo que habra una mas.
  const suya = recibida ?? (armaElegida === null ? undefined : armas[armaElegida]);
  const luego =
    b === undefined
      ? b
      : suya !== undefined
        ? conArma(b, suya, puntoArma)
        : { ...b, weapons: [...b.weapons, ...armas.slice(0, 1)] };
  const opciones = pending.data.options.map((o) =>
    describeOption(o, luego, activas >= cupo ? activas : null),
  );
  const enLaMano =
    probando ??
    (elegida === null ? undefined : opciones[elegida]?.arma) ??
    (armaElegida === null ? undefined : deArmas[armaElegida]?.arma) ??
    (b && armaVisible(recibida === null ? b.weapons : [recibida]));

  const mejora = elegida === null ? undefined : pending.data.options[elegida];
  const armaDeMejora = mejora?.type === 'weapon' ? mejora.id : undefined;
  // Lo primero que falte, en el orden de la pantalla.
  const falta =
    armas.length > 0 && suya === undefined
      ? 'Falta elegir el arma.'
      : suya !== undefined && puntoArma === null
        ? `Falta elegir qué sube con ${getWeapon(suya).name}.`
        : elegida === null
          ? 'Falta elegir la mejora.'
          : armaDeMejora !== undefined && puntoMejora === null
            ? `Falta elegir qué sube con ${getWeapon(armaDeMejora).name}.`
            : undefined;
  const nombres = [
    armaElegida === null ? undefined : deArmas[armaElegida]?.title,
    elegida === null ? undefined : opciones[elegida]?.title,
  ].filter((t) => t !== undefined);

  const caminos = (
    lista: Opcion[],
    actual: Indice | null,
    elegir: (i: Indice) => void,
    tituladoPor?: string,
  ) => (
    <div className="rejilla" role="group" aria-labelledby={tituladoPor}>
      {lista.map((opcion, index) => (
        <TarjetaBoton
          key={index}
          disabled={choose.isPending}
          seleccionada={actual === index}
          onClick={() => elegir(index as Indice)}
          alPasar={(dentro) =>
            setProbando((antes) =>
              dentro ? (opcion.arma ?? null) : antes?.id === opcion.arma?.id ? null : antes,
            )
          }
        >
          <Camino opcion={opcion} brute={b} />
        </TarjetaBoton>
      ))}
    </div>
  );

  /** Donde van los puntos de esa arma, contados sobre las cifras de `antes`. */
  const puntosDe = (
    id: string,
    antes: BruteProfile | undefined,
    elegido: Stat | null,
    elegir: (stat: Stat) => void,
  ) => {
    if (antes === undefined) return null;
    const puntos = puntosDeArma({ weapons: antes.weapons.filter((w) => w !== id) });
    return (
      <EligePunto
        titulo={`${getWeapon(id).name}: elige dónde va${puntos === 1 ? ' su punto' : `n sus ${puntos} puntos`}`}
        puntos={puntos}
        brute={antes}
        elegido={elegido}
        elegir={elegir}
        disabled={choose.isPending}
      />
    );
  };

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
          <h1 className="cartel subida-titulo">Nivel {level}</h1>
        </div>
        <div className="subida-opciones">
          {recibida !== null && (
            <section className="subida-recibida" aria-labelledby="arma-recibida">
              <Arma id={recibida} escala={1.4} />
              <div className="opcion-texto">
                <h2 id="arma-recibida">Te ha tocado un arma: {getWeapon(recibida).name}</h2>
                <p className="apagado">{describeWeapon(getWeapon(recibida))}</p>
              </div>
            </section>
          )}
          {recibida !== null && puntosDe(recibida, b, puntoArma, setPuntoArma)}
          {armas.length > 0 && (
            <>
              <h2 id="elige-arma">Elige un arma</h2>
              {caminos(deArmas, armaElegida, setArmaElegida, 'elige-arma')}
              {suya !== undefined && puntosDe(suya, b, puntoArma, setPuntoArma)}
            </>
          )}
          {(armas.length > 0 || recibida !== null) && <h2 id="elige-mejora">Elige una mejora</h2>}
          {armas.length === 0 && (
            <p className="subida-voz">Dos caminos. Uno se queda por el camino.</p>
          )}
          {b !== undefined && (
            // Con el arma ya elegida, contada: si no, decia Fuerza 3 y debajo «4 → 7».
            <TusCifras
              brute={
                puntoArma === null || luego === undefined
                  ? b
                  : {
                      ...luego,
                      maxHp: maxHpFor(aguanteEnCombate(luego.endurance, b.pets), b.level),
                    }
              }
            />
          )}
          {caminos(
            opciones,
            elegida,
            setElegida,
            armas.length > 0 || recibida !== null ? 'elige-mejora' : undefined,
          )}
          {armaDeMejora !== undefined && puntosDe(armaDeMejora, luego, puntoMejora, setPuntoMejora)}
          {choose.error && (
            <p className="error" role="alert">
              {choose.error instanceof ApiError
                ? choose.error.message
                : 'No se ha podido guardar. Revisa la conexión y vuelve a probar.'}
            </p>
          )}
          {(elegida !== null || armaElegida !== null || puntoArma !== null) && (
            <Confirmar
              disabled={choose.isPending || falta !== undefined}
              falta={falta}
              onClick={() => {
                if (elegida === null) return;
                choose.mutate({
                  choiceIndex: elegida,
                  ...(armaElegida !== null && { armaIndex: armaElegida }),
                  ...(puntoArma !== null && { puntoArma }),
                  ...(armaDeMejora !== undefined && puntoMejora !== null && { puntoMejora }),
                });
              }}
            >
              {choose.isPending
                ? 'Guardando…'
                : nombres.length === 0
                  ? 'Quedarme con esto'
                  : `Quedarme con ${nombres.join(' y ')}`}
            </Confirmar>
          )}
        </div>
      </section>
    </Pagina>
  );
}

/** Una opcion por dentro: el peleon con ella y lo que da. */
function Camino({ opcion, brute }: { opcion: Opcion; brute: BruteProfile | undefined }) {
  const { title, detail, arma, bicho, aviso } = opcion;
  return (
    <span className="opcion">
      {/* Tu peleon en todas: con el arma nueva en la mano, o como esta. Si
          solo la tuviera el arma, tiraria de la vista mas que la otra. */}
      {brute !== undefined && (
        <span className="opcion-figura" aria-hidden>
          {/* El bicho, detras de su dueno y a su escala, como en el combate:
              antes se compraba sin haberlo visto nunca. */}
          {bicho !== undefined && <Bicho id={bicho} escala={ALTO_FIGURA / 136} />}
          <Fighter
            appearance={brute.appearance}
            slug={brute.slug}
            weapon={arma ?? armaVisible(brute.weapons)}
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
  );
}
