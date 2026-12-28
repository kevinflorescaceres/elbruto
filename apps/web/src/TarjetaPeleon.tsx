import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import type { BruteProfile } from '@camorra/shared';
import { anchoNombre } from './anchoNombre.js';
import { armaVisible, Fighter } from './art/Fighter.js';
import { AvisarPeleas } from './AvisarPeleas.js';
import { Cuenta } from './Cuenta.js';
import { PeleaAlAzar } from './PeleaAlAzar.js';
import { RepartirPuntos } from './RepartirPuntos.js';
import { BuscarPelea } from './ui.js';

/**
 * Un peleon propio, con lo que puede hacer hoy: en «A pelear» de la portada y en «Mis peleones». Quien vuelve cada
 * dia viene a esto: antes tenia que entrar en cada ficha para saber si le
 * quedaban peleas.
 */
export function TarjetaPeleon({ brute }: { brute: BruteProfile }) {
  const quedan = brute.fightsLeftToday;
  return (
    <div className="tarjeta tarjeta-peleon peleon-propio">
      <Link to={`/b/${brute.slug}`} className="ficha-mini enlace-ficha">
        <div className="peleon-retrato">
          <Fighter
            appearance={brute.appearance}
            slug={brute.slug}
            weapon={armaVisible(brute.weapons)}
            encuadre="busto"
          />
          <span className="peleon-nivel">Nivel {brute.level}</span>
        </div>
        <div className="peleon-datos">
          {/* Un nombre largo achica su letra en vez de bajar a otra linea. */}
          <strong
            className="enlace-ficha-nombre"
            style={{ '--ancho-nombre': anchoNombre(brute.name) } as CSSProperties}
          >
            {brute.name}
          </strong>
          <div className="peleon-record">
            <span>
              <b>{brute.wins}</b> {brute.wins === 1 ? 'victoria' : 'victorias'}
            </span>{' '}
            <span>
              <b>{brute.losses}</b> {brute.losses === 1 ? 'derrota' : 'derrotas'}
            </span>
          </div>
        </div>
      </Link>
      {/*
       * Dos enlaces hermanos, no uno dentro de otro: no se pueden anidar. Siempre dos
       * renglones, como esta hoy y que se puede hacer: asi todas miden lo mismo.
       */}
      <div className="peleon-estado">
        {brute.pendingLevelUp ? (
          <>
            <span className="aviso">
              {brute.pendingManas ? 'Mañas por elegir' : 'Mejora pendiente'}
            </span>
            <Link to={`/b/${brute.slug}/level-up`} className="boton principal">
              {brute.pendingManas ? 'Elegir mañas' : 'Elegir mejora'}
            </Link>
          </>
        ) : quedan > 0 ? (
          <>
            <span className="peleon-quedan">
              {quedan === 1 ? 'Queda 1 pelea hoy' : `Quedan ${quedan} peleas hoy`}
            </span>
            <span className="peleon-acciones">
              <BuscarPelea slug={brute.slug} quedan={quedan} />
              <PeleaAlAzar slug={brute.slug} quedan={quedan} />
            </span>
          </>
        ) : (
          <>
            <span>Por hoy se acabó.</span>
            <span className="peleon-vuelven">
              <span>
                Vuelven en <Cuenta hasta={brute.nextResetAt} />
              </span>
              <AvisarPeleas modo="boton" />
            </span>
          </>
        )}
      </div>
      {brute.puntosPorRepartir > 0 && <RepartirPuntos brute={brute} />}
    </div>
  );
}
