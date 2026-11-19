// Entorno integration: servidor MSW + detección de solicitudes inesperadas.
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import './setup.base';
import { server } from './msw/server';
import { resetAnalyticsCalls } from './msw/analytics-handlers';
import { resetDemoCalls } from './msw/demographics-handlers';
import { resetTcCalls } from './msw/tasks-competencies-handlers';
import { resetProfileCalls } from './msw/profile-handlers';
import { resetAdminMocks } from './msw/admins-handlers';

const unexpected: string[] = [];

beforeEach(() => {
  resetAnalyticsCalls();
  resetDemoCalls();
  resetTcCalls();
  resetProfileCalls();
  resetAdminMocks();
});

beforeAll(() => {
  // jsdom no implementa canvas; axe lo consulta y ensucia la salida. Devolver null es el contrato nativo "sin contexto".
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  server.listen({
    onUnhandledRequest(request) {
      unexpected.push(`${request.method} ${request.url}`);
    },
  });
});

afterEach(() => {
  server.resetHandlers();
  // Una solicitud sin handler es un error de la prueba: se informa en el caso que la provocó.
  if (unexpected.length > 0) {
    const list = unexpected.splice(0).join(', ');
    throw new Error(`Solicitudes HTTP inesperadas (sin handler MSW): ${list}`);
  }
});

afterAll(() => server.close());
