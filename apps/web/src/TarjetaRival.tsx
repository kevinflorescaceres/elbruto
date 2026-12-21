import { esGigante, getPet, getSkill, getWeapon } from '@camorra/engine';
import type { BruteProfile, RivalArena } from '@camorra/shared';
import { armaVisible, Fighter } from './art/Fighter.js';
import { nombresCortos, textoHistorial, textoPuesto } from './rivalDetalle.js';
import { SelloRacha } from './SelloRacha.js';
import { cifraEnCombate, ESTADISTICAS, record } from './ui.js';

/**
 * El rival grande del carrusel de la arena: a la izquierda quien es hoy (racha, gigante,
 * puesto), a la derecha lo que hace falta para decidir (cifras junto a las tuyas, equipo
 * e historial entre los dos).
 */
export function TarjetaRival({ rival, yo }: { rival: RivalArena; yo: BruteProfile | undefined }) {
  const gigante = yo !== undefined && esGigante(yo.level, rival.level);
  const puesto = textoPuesto(rival.puestoHoy);
  const historial = textoHistorial(rival.rachaContigo);
  const equipo = [
    ['Armas', rival.weapons.map((id) => getWeapon(id).name)],
    ['Mañas', rival.skills.map((id) => getSkill(id).name)],
    ['Bichos', rival.pets.map((id) => getPet(id).name)],
  ] as const;

  return (
    <div className="rival-grande">
      {/* Arriba y a todo el ancho: cabe en una linea, y es lo primero que oye el lector. */}
      <strong className="rival-nombre">{rival.name}</strong>
      <div className="rival-grande-izq">
        <Fighter
          appearance={rival.appearance}
          slug={rival.slug}
          weapon={armaVisible(rival.weapons)}
          height={92}
        />
        <div className="rival-grande-sellos">
          <SelloRacha racha={rival.racha} />
          {gigante && <span className="marca-gigante">+{rival.level - yo.level} niveles</span>}
          {puesto !== null && <span className="rival-puesto">{puesto}</span>}
        </div>
      </div>
      {/* Dos grupos: uno sobre otro en vertical; lado a lado en apaisado, donde falta alto. */}
      <div className="rival-grande-der">
        <div className="rival-grande-grupo">
          {/* En dos lineas fijas: partida por el ancho, el alto cambiaba de un movil a otro. */}
          <span className="apagado">
            Nivel {rival.level} · {rival.maxHp} de vida
          </span>
          <span className="apagado">{record(rival.wins, rival.losses)}</span>
          <dl className="rival-cifras">
            {ESTADISTICAS.map(([etiqueta, campo]) => {
              const suya = cifraEnCombate(rival, campo);
              const tuya = yo === undefined ? undefined : cifraEnCombate(yo, campo);
              const marca =
                tuya === undefined || suya === tuya ? '' : suya > tuya ? 'mas' : 'menos';
              return (
                // La flecha es solo visual: el lector ya oye «Fuerza 14 tú 11».
                <div key={campo} data-marca={marca === '' ? undefined : marca}>
                  <dt>{etiqueta}</dt>
                  <dd>
                    <b>{suya}</b>
                    {marca !== '' && (
                      <span className="rival-cifra-marca" aria-hidden="true">
                        {marca === 'mas' ? '▲' : '▼'}
                      </span>
                    )}
                    {tuya !== undefined && <span className="apagado"> tú {tuya}</span>}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
        <div className="rival-grande-grupo">
          {equipo.map(
            ([titulo, nombres]) =>
              nombres.length > 0 && (
                <span key={titulo} className="rival-equipo">
                  <b>{titulo}:</b> {nombresCortos(nombres)}
                </span>
              ),
          )}
          {historial !== null && <span className="rival-historial">{historial}</span>}
        </div>
      </div>
    </div>
  );
}
