import { Link } from 'react-router-dom';
import { StatePage } from '../components/ui/StatePage';

export function ForbiddenPage() {
  return <StatePage title="Acceso denegado" description={<p role="alert">No tenés permiso para esta sección</p>}
    actions={<Link to="/">Volver a Inicio</Link>} />;
}
