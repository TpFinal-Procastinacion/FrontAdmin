import { useSession } from '../session/useSession';

export function HomePage() {
  const { profile } = useSession();

  // RequireSession garantiza sesión autenticada; esto solo acota el tipo.
  if (!profile) return null;

  return (
    <main>
      <h1>Hola, {profile.username}</h1>
      <p>Rol: {profile.rol}</p>
      <p>Próximamente se sumarán nuevas secciones al panel.</p>
    </main>
  );
}
