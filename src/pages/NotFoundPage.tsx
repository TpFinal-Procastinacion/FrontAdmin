import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <main>
      <h1>Página no encontrada</h1>
      <p>La dirección que ingresaste no existe.</p>
      <p>
        <Link to="/">Ir a Inicio</Link>
      </p>
    </main>
  );
}
