import { NavLink } from 'react-router-dom';
import { destinationsFor } from '../../app/destinations';
import { useSession } from '../../session/useSession';

export interface NavProps {
  id: string;
  open: boolean;
  onNavigate: () => void;
}

/** Menú filtrado por rol; los destinos no disponibles se muestran como "Próximamente" y no son activables. */
export function Nav({ id, open, onNavigate }: NavProps) {
  const { snapshot } = useSession();
  if (snapshot.status !== 'authenticated') return null;

  return (
    <nav id={id} aria-label="Principal" className={open ? 'nav nav--open' : 'nav'}>
      <ul className="nav__list">
        {destinationsFor(snapshot.rol).map((d) => (
          <li key={d.id}>
            {d.available ? (
              <NavLink to={d.path} end onClick={onNavigate}>
                {d.label}
              </NavLink>
            ) : (
              <span aria-disabled="true" className="nav__soon">
                {d.label} (Próximamente)
              </span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
