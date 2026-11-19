import { useSession } from '../../session/useSession';
import type { Ref } from 'react';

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
      <button
        ref={menuButtonRef}
        type="button"
        className="header__menu"
        aria-expanded={menuOpen}
        aria-controls={navId}
        onClick={onToggleMenu}
      >
        Menú
      </button>
      <div className="header__brand"><span className="brand-mark" aria-hidden="true">p.</span><strong className="header__title"><span className="brand-name">procas</span><span className="brand-caption">Panel de administración</span></strong></div>
      {profile ? (
        <span className="header__user">
          {profile.username} · {profile.rol}
        </span>
      ) : null}
      {/* El logout es local: no se promete revocación en el servidor (FR-026). */}
      <button type="button" className="header__logout" onClick={logout}>
        Cerrar sesión
      </button>
    </header>
  );
}
