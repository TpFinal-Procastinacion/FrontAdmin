import { useSession } from '../../session/useSession';
import type { Ref } from 'react';
import { Button } from '../form/Button';
import { Icon } from '../ui/Icon';

export interface HeaderProps {
  menuOpen: boolean;
  onToggleMenu: () => void;
  menuButtonRef: Ref<HTMLButtonElement>;
  navId: string;
}

export function Header({ menuOpen, onToggleMenu, menuButtonRef, navId }: HeaderProps) {
  const { profile, logout } = useSession();
  return (
    <header className="header">
      {/* Visible solo bajo 768 px (CSS). */}
      <Button variant="secondary"
        ref={menuButtonRef}
        type="button"
        className="header__menu"
        aria-expanded={menuOpen}
        aria-controls={navId}
        onClick={onToggleMenu}
      >
        <Icon name="menu" />Menú
      </Button>
      <strong className="header__title">Panel de administración</strong>
      {profile ? (
        <span className="header__user">
          {profile.username} · {profile.rol}
        </span>
      ) : null}
      {/* El logout es local: no se promete revocación en el servidor (FR-026). */}
      <Button variant="secondary" type="button" className="header__logout" onClick={logout}>
        Cerrar sesión
      </Button>
    </header>
  );
}
