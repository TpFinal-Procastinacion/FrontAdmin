import { Alert } from '../components/form/Alert';
import { Button } from '../components/form/Button';
import { SESSION_MESSAGES } from '../session/messages';
import { useSession } from '../session/useSession';
import { StatePage } from '../components/ui/StatePage';

/** Estado `recoverableError`: `/me` falló por red/5xx. Sin reintento automático (FR-019b, Q5). */
export function SessionErrorPage() {
  const { retry, logout } = useSession();
  return (
    <main>
      <StatePage title="No pudimos verificar tu sesión" description={<Alert kind="error">{SESSION_MESSAGES.verifyFailed}</Alert>} actions={<>
        <Button type="button" onClick={retry}>
          Reintentar
        </Button>{' '}
        <Button variant="secondary" type="button" onClick={logout}>
          Cerrar sesión
        </Button>
      </>} />
    </main>
  );
}
