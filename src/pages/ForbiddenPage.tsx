import { Link } from 'react-router-dom';

export function ForbiddenPage() {
  return (
    <main>
      <h1>Acceso denegado</h1>
      <p role="alert">No tenés permiso para esta sección</p>
      <p>
        <Link to="/">Volver a Inicio</Link>
      </p>
    </main>
  );
}
