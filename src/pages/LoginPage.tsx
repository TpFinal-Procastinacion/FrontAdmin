import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '../components/form/Alert';
import { Button } from '../components/form/Button';
import { PasswordField } from '../components/form/PasswordField';
import { TextField } from '../components/form/TextField';
import type { LoginError, Notice, RejectionReason } from '../session/machine';
import { SESSION_MESSAGES } from '../session/messages';
import { useSession } from '../session/useSession';
import { PageHeader } from '../components/ui/PageHeader';

export const LOGIN_ERROR_MESSAGES: Record<LoginError, string> = {
  invalidCredentials: 'Usuario o contraseña incorrectos',
  network: SESSION_MESSAGES.noConnection,
  server: 'El servidor tuvo un problema. Intentá de nuevo más tarde',
  // T026 (FR-004): 422 por zona horaria
  timezone: 'Tu zona horaria no es compatible con el servidor',
  generic: 'No se pudo iniciar sesión. Intentá de nuevo',
};

export const REJECTION_MESSAGES: Record<RejectionReason, string> = {
  profileUnavailable: 'No se pudo obtener tu perfil de administrador',
  inactive: 'Tu cuenta está desactivada',
};

export const NOTICE_MESSAGES: Record<Notice, string> = {
  expired: SESSION_MESSAGES.expired,
  loggedOut: SESSION_MESSAGES.loggedOut,
  passwordChanged: SESSION_MESSAGES.passwordChanged,
};

export function LoginPage() {
  const { snapshot, login, loginError, rejection, notice } = useSession();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ username?: string; password?: string }>({});
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);

  // La redirección con sesión activa la hace RedirectIfAuthenticated (router).
  const busy = snapshot.status === 'authenticating' || snapshot.status === 'verifyingProfile';

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current || busy) return; // un solo request por envío (SC-004)

    const next: { username?: string; password?: string } = {};
    if (username.trim() === '') next.username = 'Ingresá tu usuario';
    if (password === '') next.password = 'Ingresá tu contraseña';
    setErrors(next);
    if (next.username) {
      usernameRef.current?.focus();
      return;
    }
    if (next.password) {
      passwordRef.current?.focus();
      return;
    }

    submitting.current = true;
    const sent = password;
    setPassword(''); // la contraseña no permanece en el formulario (FR-007)
    try {
      await login(username.trim(), sent);
    } finally {
      submitting.current = false;
    }
  }

  const message = loginError
    ? LOGIN_ERROR_MESSAGES[loginError]
    : rejection
      ? REJECTION_MESSAGES[rejection]
      : null;

  return (
    <main className="login">
      <PageHeader title="Ingresar al panel" />
      {notice && !message ? <Alert>{NOTICE_MESSAGES[notice]}</Alert> : null}
      {message ? <Alert kind="error">{message}</Alert> : null}
      <form onSubmit={onSubmit} noValidate>
        <TextField
          ref={usernameRef}
          label="Usuario"
          name="username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          error={errors.username}
          disabled={busy}
        />
        <PasswordField
          ref={passwordRef}
          label="Contraseña"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          disabled={busy}
        />
        <Button type="submit" busy={busy}>
          {busy ? 'Ingresando…' : 'Ingresar'}
        </Button>
      </form>
    </main>
  );
}
