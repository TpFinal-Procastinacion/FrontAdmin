import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { getApiBaseUrl } from './config/env';
import './styles/tokens.css';
import './styles/global.css';
import { StatePage } from './components/ui/StatePage';
import { Alert } from './components/form/Alert';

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
      <StatePage title="Error de configuración" description={<Alert kind="error">{error instanceof Error ? error.message : 'Configuración inválida.'}</Alert>} />
    </main>,
  );
}
