import { Link } from 'react-router-dom';
import { StatePage } from '../components/ui/StatePage';

export function NotFoundPage() {
  return (
    <main>
      <StatePage title="Página no encontrada" description={<p>La dirección que ingresaste no existe.</p>} actions={<Link className="btn btn--secondary" to="/">Ir a Inicio</Link>} />
    </main>
  );
}
