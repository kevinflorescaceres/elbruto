import {
  ARMA_CAMPEON,
  esGigante,
  getPet,
  getSkill,
  getWeapon,
  llevaArmaDeCampeon,
  xpPorPelea,
} from '@camorra/engine';
import type { BruteProfile, RivalArena } from '@camorra/shared';
import { type CSSProperties, type ReactNode, useId } from 'react';
import { Arma } from './art/Arma.js';
import { Bicho } from './art/Bicho.js';
import { armaVisible, Fighter } from './art/Fighter.js';
import { Cinta } from './Cinta.js';
import { explicaCinta } from './competencia.js';
import { textoPrecio } from './portada.js';
import { PistaToque } from './PistaToque.js';
import { selloDeRacha } from './rachas.js';
import { PISTA_VENCIDO, textoHistorial } from './rivalDetalle.js';
import { SelloRacha } from './SelloRacha.js';
import { cifraEnCombate, cuenta, ESTADISTICAS, record } from './ui.js';

const ESCALA_ARMA = 1.2;
const ESCALA_BICHO = 0.32;

/** El id del contenido de la tarjeta: el boton que la cubre toma de ahi su nombre. */
export const idTarjetaRival = (slug: string) => `rival-${slug}`;

/**
 * El rival grande del carrusel de la arena. El boton que lo elige va debajo y cubre la
 * tarjeta entera (`boton`): dentro de un boton no caben los botones del equipo, que
 * abren su popover. Encima, quien es (racha, gigante, puesto), el peleon, lo que lleva y
 * sus cifras frente a las tuyas.
 */
export function TarjetaRival({
  rival,
  yo,
  boton,
  enTab,
}: {
  rival: RivalArena;
  yo: BruteProfile | undefined;
  boton: ReactNode;
  /** -1 si no es la centrada: como su boton, el equipo no entra en el orden del Tab. */
  enTab?: number | undefined;
}) {
  const gigante = yo !== undefined && esGigante(yo.level, rival.level);
  const puesto = rival.puestoHoy;
  const racha = rival.rachaContigo ?? 0;
  const historial = textoHistorial(racha);

  return (
    <div className="rival-ficha">
      {boton}
      <div className="rival-grande" id={idTarjetaRival(rival.slug)}>
        <div className="rival-cabeza">
          <strong className="rival-nombre">{rival.name}</strong>
        </div>
        <span className="rival-record">
          <span className="rival-nivel">Nivel {rival.level}</span>
          <span className="rival-balance"> · {record(rival.wins, rival.losses)}</span>
        </span>
        {rival.vencidoHoy && (
          <div className="rival-liston">
            <PistaToque texto={PISTA_VENCIDO} tabIndex={enTab} describe>
              <span>Ya vencido</span>
            </PistaToque>
          </div>
        )}
        <div className="rival-grande-sellos">
          {gigante && (
            <PistaToque
              texto={`Es un gigante. Vas en desventaja, pero ganarle da ${xpPorPelea(yo.level, rival.level, true)} de experiencia, lo máximo.`}
              tabIndex={enTab}
              describe
            >
              <span className="marca-gigante">+{rival.level - yo.level} niveles</span>
            </PistaToque>
          )}
          {yo !== undefined && (
            <span className="rival-xp">+{xpPorPelea(yo.level, rival.level, true)} XP si ganas</span>
          )}
          {rival.precio !== null && (
            <span className="rival-xp rival-precio">{textoPrecio(rival.precio)}</span>
          )}
          {selloDeRacha(rival.racha) !== null && (
            <PistaToque texto={`Lleva ${rival.racha} victorias seguidas`} tabIndex={enTab}>
              <SelloRacha racha={rival.racha} />
            </PistaToque>
          )}
          {rival.cinta !== null && (
            <PistaToque texto={explicaCinta(rival.cinta)} tabIndex={enTab}>
              <Cinta cinta={rival.cinta} />
            </PistaToque>
          )}
          {puesto !== null && (
            <PistaToque texto={`Va ${puesto}.º en la competencia de hoy`} tabIndex={enTab} describe>
              <span className="rival-puesto" data-rango={rangoPuesto(puesto)}>
                <b>{puesto}.º</b> <small>del día</small>
              </span>
            </PistaToque>
          )}
        </div>
        <div className="rival-figura">
          <Fighter
            appearance={rival.appearance}
            slug={rival.slug}
            weapon={armaVisible(rival.weapons)}
            height={136}
          />
        </div>
        <EquipoRival rival={rival} enTab={enTab} />
        <DueloCifras rival={rival} yo={yo} />
        {/* La linea queda aunque no haya historial: todas las tarjetas miden lo mismo. */}
        <span
          className="rival-historial"
          data-lado={racha > 0 ? 'gana' : racha < 0 ? 'pierde' : undefined}
        >
          {racha !== 0 && (
            // Una marca por pelea de la racha, como en un marcador; mas de 5 no caben.
            <span className="rival-historial-marcas" aria-hidden="true">
              {Array.from({ length: Math.min(Math.abs(racha), 5) }, (_, i) => (
                <i key={i} />
              ))}
            </span>
          )}
          {historial}
        </span>
      </div>
    </div>
  );
}

/** Del 1 al 3, el metal de su medalla; del 4 al 10, el cartel del top 10; luego, nada. */
function rangoPuesto(puesto: number): string | undefined {
  if (puesto === 1) return 'oro';
  if (puesto === 2) return 'plata';
  if (puesto === 3) return 'bronce';
  return puesto <= 10 ? 'top' : undefined;
}

type Fila = [etiqueta: string, suya: number, tuya: number | undefined];

/** Sus cifras frente a las tuyas, en barras enfrentadas: el rival en acento, tu en bronce. */
function DueloCifras({ rival, yo }: { rival: RivalArena; yo: BruteProfile | undefined }) {
  const filas: Fila[] = [
    ['Vida', rival.maxHp, yo?.maxHp],
    ...ESTADISTICAS.map(([etiqueta, campo]): Fila => [
      etiqueta,
      cifraEnCombate(rival, campo),
      yo === undefined ? undefined : cifraEnCombate(yo, campo),
    ]),
  ];
  return (
    <div className="rival-duelo">
      <div className="rival-duelo-fila rival-duelo-cabecera" aria-hidden="true">
        <span className="rival-duelo-suya">Rival</span>
        <span className="rival-duelo-tuya">Tú</span>
      </div>
      {filas.map(([etiqueta, suya, tuya]) => {
        const tope = Math.max(suya, tuya ?? 0, 1);
        const manda =
          tuya === undefined || suya === tuya ? undefined : suya > tuya ? 'suya' : 'tuya';
        return (
          // Se oye «Fuerza 14 tú 11»: la etiqueta va primero en el DOM y al centro en pantalla.
          <div key={etiqueta} className="rival-duelo-fila" data-manda={manda}>
            <span className="rival-duelo-etiqueta">{etiqueta}</span>
            <span className="rival-duelo-suya" style={{ '--p': suya / tope } as CSSProperties}>
              <b>{suya}</b>
              <Pista />
            </span>
            <span
              className="rival-duelo-tuya"
              style={{ '--p': (tuya ?? 0) / tope } as CSSProperties}
            >
              {tuya !== undefined && (
                <>
                  <span className="solo-lector"> tú </span>
                  <Pista />
                  <b>{tuya}</b>
                </>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

const Pista = () => (
  <span className="rival-duelo-pista" aria-hidden="true">
    <span />
  </span>
);

/** «2 armas», «1 maña», «0 bichos»: cada una abre su popover con lo que lleva. */
function EquipoRival({ rival, enTab }: { rival: RivalArena; enTab: number | undefined }) {
  const base = useId();
  const piezas = (dibujos: { clave: string; dibujo: ReactNode; nombre: string }[]) => (
    <ul className="rival-pop-lista-piezas">
      {dibujos.map((p) => (
        <li key={p.clave}>
          <span className="pieza-dibujo">{p.dibujo}</span>
          <span className="pieza-nombre">{p.nombre}</span>
        </li>
      ))}
    </ul>
  );
  // Aqui se le ataca: si fue primero ayer, sale con la Defensora.
  const armas = llevaArmaDeCampeon(rival.cinta)
    ? [ARMA_CAMPEON.id, ...rival.weapons]
    : rival.weapons;
  const grupos = [
    {
      clave: 'armas',
      titulo: 'Armas',
      cuantas: armas.length,
      texto: cuenta(armas.length, 'arma', 'armas'),
      lista: piezas(
        armas.map((id) => ({
          clave: id,
          dibujo: <Arma id={id} escala={ESCALA_ARMA} />,
          nombre: getWeapon(id).name,
        })),
      ),
    },
    {
      clave: 'manas',
      titulo: 'Mañas',
      cuantas: rival.skills.length,
      texto: cuenta(rival.skills.length, 'maña', 'mañas'),
      lista: (
        <ul className="rival-pop-lista-manas">
          {rival.skills.map((id) => (
            <li key={id}>{getSkill(id).name}</li>
          ))}
        </ul>
      ),
    },
    {
      clave: 'bichos',
      titulo: 'Bichos',
      cuantas: rival.pets.length,
      texto: cuenta(rival.pets.length, 'bicho', 'bichos'),
      // Puede llevar dos del mismo: el indice los distingue.
      lista: piezas(
        rival.pets.map((id, i) => ({
          clave: `${id}-${i}`,
          dibujo: <Bicho id={id} escala={ESCALA_BICHO} />,
          nombre: getPet(id).name,
        })),
      ),
    },
  ];

  return (
    <div className="rival-equipo">
      {grupos.map((g) => {
        if (g.cuantas === 0) {
          return (
            <span key={g.clave} className="rival-equipo-boton rival-equipo-vacio">
              {g.texto}
            </span>
          );
        }
        const id = `${base}-${g.clave}`;
        return (
          <span key={g.clave} className="rival-equipo-grupo">
            <button
              type="button"
              className="rival-equipo-boton"
              tabIndex={enTab}
              popoverTarget={id}
            >
              {g.texto}
            </button>
            <div
              id={id}
              popover="auto"
              role="dialog"
              aria-labelledby={`${id}-titulo`}
              className="rival-pop"
            >
              <div className="rival-pop-cabeza">
                <h2 id={`${id}-titulo`}>
                  {g.titulo} de {rival.name}
                </h2>
                <button
                  type="button"
                  className="rival-pop-cerrar"
                  popoverTarget={id}
                  popoverTargetAction="hide"
                  aria-label="Cerrar"
                >
                  ×
                </button>
              </div>
              {g.lista}
            </div>
          </span>
        );
      })}
    </div>
  );
}
