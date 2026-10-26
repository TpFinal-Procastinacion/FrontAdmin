import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Nav } from './Nav';

const NAV_ID = 'main-nav';

/** Barra lateral en escritorio; bajo 768 px el menú se colapsa tras el botón "Menú" (FR-029, FR-030). */
export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // Cerrar al navegar (incluye Atrás/Adelante).
  useEffect(() => {
    setMenuOpen(false);
  }, [location.key]);

  // Escape cierra el menú y devuelve el foco a "Menú" (FR-031).
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <div className="layout">
      <a className="skip-link" href="#contenido" onClick={(event) => { event.preventDefault(); document.getElementById('contenido')?.focus(); }}>Saltar al contenido</a>
      <Header
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((open) => !open)}
        menuButtonRef={menuButtonRef}
        navId={NAV_ID}
      />
      <div className="layout__body">
        <Nav id={NAV_ID} open={menuOpen} onNavigate={closeMenu} />
        <main id="contenido" tabIndex={-1} className="layout__content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
