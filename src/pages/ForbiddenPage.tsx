import { Link } from 'react-router-dom';
import { StatePage } from '../components/ui/StatePage';
import { Alert } from '../components/form/Alert';

export function ForbiddenPage() {
  return (
    <StatePage title="Acceso denegado" description={<Alert kind="error">No tenés permiso para esta sección</Alert>} actions={<Link className="btn btn--secondary" to="/">Volver a Inicio</Link>} />
  );
}
