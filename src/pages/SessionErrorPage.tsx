import { Alert } from '../components/form/Alert';
import { Button } from '../components/form/Button';
import { SESSION_MESSAGES } from '../session/messages';
import { useSession } from '../session/useSession';

/** Estado `recoverableError`: `/me` falló por red/5xx. Sin reintento automático (FR-019b, Q5). */
export function SessionErrorPage() {
  const { retry, logout } = useSession();
  return (
    <main>
      <h1>No pudimos verificar tu sesión</h1>
      <Alert kind="error">{SESSION_MESSAGES.verifyFailed}</Alert>
      <p>
        <Button type="button" onClick={retry}>
          Reintentar
        </Button>{' '}
        <Button type="button" onClick={logout}>
          Cerrar sesión
        </Button>
      </p>
    </main>
  );
}
