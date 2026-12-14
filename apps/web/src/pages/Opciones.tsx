import { useState } from 'react';
import { AvisarPeleas } from '../AvisarPeleas.js';
import { aplicarFondo } from '../fondo.js';
import { guardarOpciones, leerOpciones } from '../opciones.js';
import { Pagina, useVolverAPortada } from '../ui.js';

/** Opciones sin cuenta: se guardan en este navegador. */
export function OpcionesPage() {
  const volver = useVolverAPortada();
  const [opciones, setOpciones] = useState(leerOpciones);

  return (
    <Pagina
      volver={volver}
      cabecera={{
        titulo: 'Opciones',
        bajada: 'Casi todas se guardan en este navegador. No hace falta cuenta.',
      }}
    >
      <div className="tarjeta">
        <label className="ajuste">
          <input
            type="checkbox"
            checked={opciones.novedadesAlEntrar}
            onChange={(e) => {
              const nuevas = { ...opciones, novedadesAlEntrar: e.target.checked };
              setOpciones(nuevas);
              guardarOpciones(nuevas);
            }}
          />
          <span>
            <strong>Mostrar las novedades al entrar</strong>
            <span className="apagado">
              Cuando haya algo nuevo que no hayas visto, te lo contamos en una ventana al entrar.
            </span>
          </span>
        </label>
        <label className="ajuste">
          <input
            type="checkbox"
            checked={opciones.peleasAlEntrar}
            onChange={(e) => {
              const nuevas = { ...opciones, peleasAlEntrar: e.target.checked };
              setOpciones(nuevas);
              guardarOpciones(nuevas);
            }}
          />
          <span>
            <strong>Avisarme de las peleas que tuve mientras no estaba</strong>
            <span className="apagado">
              Si otros jugadores atacaron a tus peleones, te lo contamos en una ventana al entrar.
            </span>
          </span>
        </label>
        <label className="ajuste">
          <input
            type="checkbox"
            checked={opciones.fondoFijo}
            onChange={(e) => {
              const nuevas = { ...opciones, fondoFijo: e.target.checked };
              setOpciones(nuevas);
              guardarOpciones(nuevas);
              aplicarFondo(nuevas.fondoFijo);
            }}
          />
          <span>
            <strong>Dejar el fondo quieto</strong>
            <span className="apagado">
              El fondo cambia con la hora: amanecer, mediodía, atardecer y noche en el puerto. Con
              esto se queda siempre el mismo muro.
            </span>
          </span>
        </label>
        <AvisarPeleas modo="casilla" />
      </div>
    </Pagina>
  );
}
