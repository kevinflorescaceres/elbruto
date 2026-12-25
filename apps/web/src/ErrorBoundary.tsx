import { Component, type ErrorInfo, type ReactNode } from 'react';

/**
 * Sin esto, cualquier error de render deja la pagina en blanco y el jugador no
 * sabe si ha fallado el juego o su conexion.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { fallo: Error | null }> {
  override state: { fallo: Error | null } = { fallo: null };

  static getDerivedStateFromError(fallo: Error): { fallo: Error } {
    return { fallo };
  }

  override componentDidCatch(fallo: Error, info: ErrorInfo): void {
    console.error('Camorra se ha caido:', fallo, info.componentStack);
  }

  override render(): ReactNode {
    if (this.state.fallo === null) return this.props.children;
    return (
      <main>
        <h1>No se pudo mostrar la página</h1>
        <p className="apagado">
          Recárgala y prueba otra vez. Si sigue igual, avísanos y lo revisamos.
        </p>
        <div className="fila">
          <button onClick={() => window.location.reload()}>Recargar</button>
          <a href="/" className="boton">
            Volver al principio
          </a>
        </div>
        <details className="combate-texto">
          <summary className="apagado">Detalle técnico</summary>
          <pre className="error-detalle">{this.state.fallo.message}</pre>
        </details>
      </main>
    );
  }
}
