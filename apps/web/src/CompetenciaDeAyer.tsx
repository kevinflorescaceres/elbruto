/** Como les fue a los mios en la competencia que ya cerro, en la portada de quien ya juega. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { cintaDePuesto, TRAMOS } from '@camorra/engine';
import type { AvisoCompetencia } from '@camorra/shared';
import { api } from './api.js';
import { Cara } from './Cara.js';
import { Escarapela } from './Cinta.js';
import {
  RESULTADOS_VISIBLES,
  textoBalance,
  textoPodioPasado,
  textoPremio,
  textoPuesto,
} from './competenciaAyer.js';
import { textoTramo } from './portada.js';

function Resultado({ resultado }: { resultado: AvisoCompetencia['resultados'][number] }) {
  const { name, slug, appearance, puesto } = resultado;
  const cinta = puesto === null ? null : cintaDePuesto(puesto);
  const tramo = TRAMOS.find((t) => t.id === resultado.tramo);
  const premio = textoPremio(resultado);
  return (
    <li className="ataque">
      <Cara appearance={appearance} slug={slug} />
      <div className="ataque-texto">
        <p className="ayer-nombre">
          <Link to={`/b/${slug}`}>{name}</Link>
          {cinta === null ? (
            <span className="ayer-puesto">{textoPuesto(resultado)}</span>
          ) : (
            <span className="cinta" data-metal={cinta}>
              <Escarapela metal={cinta} />
              {textoPuesto(resultado)}
            </span>
          )}
        </p>
        <p className="ataque-detalle">
          {tramo !== undefined && <span>{textoTramo(tramo)}</span>}
          <span>{textoBalance(resultado)}</span>
        </p>
        {premio !== null && <p className="ayer-premio">{premio}</p>}
      </div>
    </li>
  );
}

export function CompetenciaDeAyer({ aviso }: { aviso: AvisoCompetencia }) {
  const { dia, resultados, podios } = aviso;
  const queryClient = useQueryClient();
  const [todos, setTodos] = useState(false);
  const lista = useRef<HTMLUListElement>(null);
  // «Ver más» desaparece al pulsarlo: el foco pasa al primero de los que salen.
  useEffect(() => {
    if (todos) lista.current?.children[RESULTADOS_VISIBLES]?.querySelector('a')?.focus();
  }, [todos]);
  const descartar = useMutation({
    mutationFn: api.descartarCompetencia,
    onSuccess: async () => {
      const queryKey = ['avisos', 'competencia'];
      // Una respuesta pedida antes del descarte lo traeria de vuelta.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<AvisoCompetencia>(queryKey, { dia, resultados: [], podios: [] });
      setTodos(false);
      // El boton pulsado desaparece: sin esto el foco se perderia en el body.
      document.getElementById('hoy-pelear')?.focus({ preventScroll: true });
    },
  });
  if (resultados.length === 0 && podios.length === 0) return null;

  const resto = todos ? 0 : resultados.length - RESULTADOS_VISIBLES;
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-ayer">
      <div className="hoy-cabecera">
        <h2 id="hoy-ayer">{resultados.length > 0 ? 'La competencia de ayer' : 'Tus podios'}</h2>
        <button
          type="button"
          className="boton-texto"
          // Sin apagarlo mientras envia: perderia el foco, y si falla hay que volver a pulsarlo.
          onClick={() => {
            if (!descartar.isPending) descartar.mutate(dia);
          }}
        >
          Ya lo vi<span className="solo-lector">, quitar el aviso de la competencia</span>
        </button>
      </div>
      {descartar.isError && (
        <p className="error" role="alert">
          No se ha podido quitar. Prueba otra vez.
        </p>
      )}
      {resultados.length > 0 && (
        <ul className="ataques" ref={lista}>
          {(todos ? resultados : resultados.slice(0, RESULTADOS_VISIBLES)).map((r) => (
            <Resultado key={r.slug} resultado={r} />
          ))}
        </ul>
      )}
      {resto > 0 && (
        <button type="button" className="boton-texto" onClick={() => setTodos(true)}>
          Ver {resto} más
        </button>
      )}
      {podios.length > 0 && (
        <div className="ayer-podios">
          {resultados.length > 0 && <p>También hiciste podio:</p>}
          <ul role="list">
            {podios.map((p) => {
              const cinta = cintaDePuesto(p.puesto);
              return (
                <li key={`${p.dia}-${p.slug}`}>
                  {cinta !== null && (
                    <span className="cinta" data-metal={cinta}>
                      <Escarapela metal={cinta} />
                    </span>
                  )}
                  <span>
                    <Link to={`/b/${p.slug}`}>{p.name}</Link> {textoPodioPasado(p, dia)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
