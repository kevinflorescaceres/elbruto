import { Link } from 'react-router';
import perdido from '../art/perdido.svg';
import quieto from '../art/perdido-quieto.svg';
import { Pagina } from '../ui.js';

/** Una direccion que no lleva a nada. Si falta un peleon o un combate, lo dice su pagina. */
export function NoEncontradaPage() {
  return (
    <Pagina pestana="Página no encontrada">
      <section className="perdido">
        <picture>
          <source media="(prefers-reduced-motion: reduce)" srcSet={quieto} />
          <img src={perdido} width={600} height={400} alt="" />
        </picture>
        <h1>Por aquí no hay nadie</h1>
        <p>Esta página no existe, o el enlace está mal copiado.</p>
        <div className="fila">
          <Link to="/" className="boton principal">
            Volver al principio
          </Link>
          <Link to="/competencia" className="boton">
            Ver la competencia
          </Link>
        </div>
      </section>
    </Pagina>
  );
}
