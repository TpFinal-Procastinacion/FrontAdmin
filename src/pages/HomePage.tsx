import { useSession } from '../session/useSession';
import { PageHeader } from '../components/ui/PageHeader';

export function HomePage() {
  const { profile } = useSession();

  // RequireSession garantiza sesión autenticada; esto solo acota el tipo.
  if (!profile) return null;

  return (
    <section>
      <PageHeader title={<>Hola, {profile.username}</>} />
      <p>Rol: {profile.rol}</p>
      <p>Próximamente se sumarán nuevas secciones al panel.</p>
    </section>
  );
}
