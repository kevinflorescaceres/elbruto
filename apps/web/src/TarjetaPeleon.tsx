import type { CSSProperties } from 'react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { BruteProfile } from '@camorra/shared';
import { anchoNombre } from './anchoNombre.js';
import { armaVisible, Fighter } from './art/Fighter.js';
import { AvisarPeleas } from './AvisarPeleas.js';
import { Cuenta } from './Cuenta.js';
import { BuscarPelea, Boton } from './ui.js';
import { Modal } from './Modal.js';
import { useDisableBrute, useEnableBrute } from './hooks.js';

/**
 * Un peleon propio, con lo que puede hacer hoy: en «A pelear» de la portada y en «Mis peleones». Quien vuelve cada
 * dia viene a esto: antes tenia que entrar en cada ficha para saber si le
 * quedaban peleas.
 */
export function TarjetaPeleon({ brute }: { brute: BruteProfile }) {
  const quedan = brute.fightsLeftToday;
  const isDisabled = brute.status === 'DISABLED';
  const isBanned = brute.status === 'BANNED';
  const isActive = brute.status === 'ACTIVE';
  const [showDisableModal, setShowDisableModal] = useState(false);
  const [disableReason, setDisableReason] = useState('');

  const disableMutation = useDisableBrute(brute.slug);
  const enableMutation = useEnableBrute(brute.slug);

  const handleDisable = () => {
    if (disableReason.trim()) {
      disableMutation.mutate(disableReason.trim());
    } else {
      disableMutation.mutate(undefined);
    }
    setShowDisableModal(false);
    setDisableReason('');
  };

  const handleEnable = () => {
    enableMutation.mutate();
  };

  return (
    <div
      className={`tarjeta tarjeta-peleon peleon-propio ${isDisabled || isBanned ? 'peleon-deshabilitado' : ''}`}
      style={{ filter: isDisabled || isBanned ? 'grayscale(100%)' : 'none' }}
    >
      <Link to={`/b/${brute.slug}`} className="ficha-mini enlace-ficha">
        <div className="peleon-retrato">
          <Fighter
            appearance={brute.appearance}
            slug={brute.slug}
            weapon={armaVisible(brute.weapons)}
            encuadre="busto"
          />
          <span className="peleon-nivel">Nivel {brute.level}</span>
          {(isDisabled || isBanned) && (
            <span className={isBanned ? 'peleon-badge-baneado' : 'peleon-badge-deshabilitado'}>
              {isBanned ? 'Baneado' : 'Deshabilitado'}
            </span>
          )}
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
        {isDisabled ? (
          <>
            <span className="aviso">Deshabilitado</span>
            <Boton onClick={handleEnable} disabled={enableMutation.isPending}>
              Habilitar
            </Boton>
          </>
        ) : isBanned ? (
          <>
            <span className="aviso">Baneado por un administrador</span>
          </>
        ) : brute.pendingLevelUp ? (
          <>
            <span className="aviso">Mejora pendiente</span>
            <Link to={`/b/${brute.slug}/level-up`} className="boton principal">
              Elegir mejora
            </Link>
          </>
        ) : quedan > 0 ? (
          <>
            <span className="peleon-quedan">
              {quedan === 1 ? 'Queda 1 pelea hoy' : `Quedan ${quedan} peleas hoy`}
            </span>
            <BuscarPelea slug={brute.slug} quedan={quedan} />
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
        {(isActive || isDisabled) && (
          <div className="peleon-acciones">
            {isActive && (
              <Boton
                onClick={() => setShowDisableModal(true)}
                disabled={disableMutation.isPending}
                tipo="secundario"
              >
                Deshabilitar
              </Boton>
            )}
          </div>
        )}
      </div>

      <Modal abierto={showDisableModal} alCerrar={() => setShowDisableModal(false)} titulo="Deshabilitar peleón" foco="campo">
        <p>El peleón no aparecerá en la arena ni en el ranking, pero conservará todo su progreso.</p>
        <label htmlFor="disable-reason" className="bloque">
          <span>Razón (opcional)</span>
          <textarea
            id="disable-reason"
            value={disableReason}
            onChange={(e) => setDisableReason(e.target.value)}
            placeholder="¿Por qué lo deshabilitas?"
            maxLength={500}
            rows={3}
          />
        </label>
        <div className="fila">
          <Boton onClick={() => setShowDisableModal(false)}>Cancelar</Boton>
          <Boton onClick={handleDisable} disabled={disableMutation.isPending} tipo="principal">
            Deshabilitar
          </Boton>
        </div>
      </Modal>
    </div>
  );
}
