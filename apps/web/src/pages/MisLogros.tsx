import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { getLogro, siguienteMeta } from '@camorra/engine';
import type { Logros } from '@camorra/shared';
import { api } from '../api.js';
import { Esqueleto } from '../Esqueleto.js';
import { useLogros, useMe } from '../hooks.js';
import { cifra, esDeUnaVez, GRUPOS, metaDe, TEXTO_LOGRO } from '../logros.js';
import { formatearFecha } from '../fecha.js';
import { Barra, Boton, Pagina, PuntoNovedad } from '../ui.js';
import { INICIO } from '../inicio.js';

const CABECERA = { titulo: 'Mis logros', bajada: 'Son tuyos, no de un peleón. Solo los ves tú.' };

/** Los logros de quien juega: hasta donde ha llegado en cada uno y cuando gano cada nivel. */
export function MisLogrosPage() {
  const logros = useLogros();
  const me = useMe();
  const queryClient = useQueryClient();
  const hayNuevos = logros.data?.logros.some((l) => l.ganados.some((g) => g.nuevo)) ?? false;
  // Los puntos siguen mientras no se salga: lo visto se pide otra vez al volver a entrar.
  // Y se espera a tenerlos: apuntados antes, la respuesta que venia los traia ya sin su punto.
  const { isFetching } = logros;
  useEffect(() => {
    if (!hayNuevos || isFetching) return;
    // Si falla, siguen saliendo como nuevos la proxima vez.
    api.logrosVistos().then(
      () => queryClient.invalidateQueries({ queryKey: ['logros'], refetchType: 'none' }),
      () => undefined,
    );
  }, [hayNuevos, isFetching, queryClient]);

  if (logros.isPending)
    return (
      <Pagina esperando volver={INICIO} cabecera={CABECERA}>
        <Esqueleto forma="lista" />
      </Pagina>
    );
  if (logros.data === undefined)
    return (
      <Pagina volver={INICIO} cabecera={CABECERA}>
        <p>No se han podido cargar tus logros.</p>
        <Boton tipo="principal" onClick={() => void logros.refetch()}>
          Reintentar
        </Boton>
      </Pagina>
    );
  return (
    <Pagina volver={INICIO} cabecera={CABECERA}>
      {me.data?.account === null && (
        <p>
          Sin cuenta, tus logros se quedan en este navegador.{' '}
          <Link to="/cuenta?modo=crear" className="enlace-toque">
            Crear una cuenta
          </Link>
        </p>
      )}
      {GRUPOS.map(({ titulo, logros: suyos }) => (
        <section key={titulo} className="logros-grupo" aria-labelledby={`logros-${suyos[0]}`}>
          <h2 id={`logros-${suyos[0]}`}>{titulo}</h2>
          <div className="logros">
            {suyos.map((id) => {
              const logro = logros.data.logros.find((l) => l.id === id);
              return logro !== undefined && <FilaLogro key={id} logro={logro} />;
            })}
          </div>
        </section>
      ))}
    </Pagina>
  );
}

/** Una linea: los niveles que tiene y cuanto lleva. Los pasos, con su fecha, al tocarla. */
function FilaLogro({ logro: { id, progreso, ganados } }: { logro: Logros['logros'][number] }) {
  const { nombre, que } = TEXTO_LOGRO[id];
  const { niveles } = getLogro(id);
  const meta = siguienteMeta(id, progreso);
  const ultimo = ganados.at(-1);
  const unico = esDeUnaVez(id);
  // «Peldano» y no «nivel»: el nivel es el del peleon.
  const peldano = `peldaño ${ganados.length} de ${niveles.length}`;
  return (
    <details className="logro">
      <summary>
        {/* Aqui ira el dibujo de cada logro, cuando los haya. */}
        <span className={ultimo ? 'logro-sello ganado' : 'logro-sello'} aria-hidden="true">
          <span>{unico ? (ultimo ? '✓' : '') : ultimo?.nivel}</span>
        </span>
        <div className="logro-linea">
          <div>
            <h3>
              {nombre}
              {ganados.some((g) => g.nuevo) && <PuntoNovedad texto="nuevo" />}
            </h3>
            <span className="solo-lector">{unico ? ', ' : `, ${peldano}, `}</span>
            {ultimo !== undefined && (
              <span className="logro-ultimo">
                {/* En el telefono solo cabe la fecha; lo que gano sale al abrir. */}
                {!unico && <span className="logro-que">{metaDe(id, ultimo.nivel)} · </span>}
                {ultimo.antesDe && 'antes del '}
                {ultimo.dia.split('-').reverse().join('/')}
                <span className="solo-lector">, </span>
              </span>
            )}
          </div>
          <span>
            {unico
              ? ultimo
                ? 'Ganado'
                : 'Sin ganar'
              : meta === null
                ? 'Completo'
                : `${cifra(progreso)} de ${cifra(meta)}`}
          </span>
        </div>
      </summary>
      <div className="logro-detalle">
        <p>{que}</p>
        {!unico && (
          <>
            {meta === null ? (
              <p>Llevas {cifra(progreso)}.</p>
            ) : (
              <Barra de={progreso} entre={meta} etiqueta="Progreso" sinCabecera />
            )}
            <p className="logro-peldano">
              {ganados.length === 0 ? `Tiene ${niveles.length} peldaños` : `Vas en el ${peldano}`}
            </p>
            <ul className="logro-niveles">
              {niveles.map((pide, i) => {
                const ganado = ganados.find((g) => g.nivel === i + 1);
                return (
                  <li key={pide} className={claseNivel(i + 1, ultimo?.nivel ?? 0)}>
                    <span>{metaDe(id, i + 1)}</span>
                    {ganado === undefined ? (
                      <span className="logro-falta">Sin ganar</span>
                    ) : (
                      <time dateTime={ganado.dia}>{fechaDe(ganado)}</time>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </details>
  );
}

/** El que tiene ahora destaca, y los que ya paso quedan apagados. */
const claseNivel = (nivel: number, actual: number): string | undefined =>
  nivel === actual ? 'actual' : nivel < actual ? 'pasado' : undefined;

const fechaDe = ({ dia, antesDe }: { dia: string; antesDe: boolean }): string =>
  `${antesDe ? 'Antes del ' : ''}${formatearFecha(dia)}`;
