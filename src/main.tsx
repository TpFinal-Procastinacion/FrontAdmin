import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { getApiBaseUrl } from './config/env';
import './styles/tokens.css';
import './styles/global.css';

const root = createRoot(document.getElementById('root')!);

try {
  getApiBaseUrl(); // falla temprano con mensaje claro si falta la configuración (FR-020)
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
} catch (error) {
  root.render(
    <main>
      <h1>Error de configuración</h1>
      <p role="alert">{error instanceof Error ? error.message : 'Configuración inválida.'}</p>
    </main>,
  );
}
