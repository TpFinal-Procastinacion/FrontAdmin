import { describe, expect, it } from 'vitest';
import { ApiError, apiErrorFromResponse } from '../../src/api/errors';
import { errorMessage, isUncertain } from '../../src/admins/error-messages';
import * as copy from '../../src/admins/copy';
describe('mensajes de gestión', () => {
  it('usa textos propios sin términos internos ni promesas de cierre de sesiones', () => {
    const messages = [...Object.values(copy), ...['forbidden', 'notFound', 'validation', 'conflict', 'server'].map(kind => errorMessage(new ApiError(kind as ApiError['kind']), 'create'))];
    expect(JSON.stringify(messages)).not.toMatch(/APIAdmin|bcrypt|token|endpoint|Postgres|hash|\bdetail\b|\bmsg\b|\binput\b|\b(?:401|403|404|422|500)\b/i);
    expect(copy.sessionWarning).toContain('pueden seguir activas'); expect(copy.verificationWarning).toContain('podría procesarse después');
    expect(errorMessage(new ApiError('conflict'), 'create')).toBe('El usuario o el email pueden estar en uso');
    expect(errorMessage(new ApiError('conflict'), 'edit')).toBe('Ese email ya está en uso');
    expect(errorMessage(new ApiError('forbidden'), 'delete', 'SUPERADMIN')).toContain('protegida');
  });
  it('normaliza toda la matriz de validación sin reproducir mensajes del servidor', () => {
    for (const field of ['username', 'email', 'password']) for (const code of ['string_too_short', 'string_too_long', 'value_error']) {
      const error = apiErrorFromResponse(422, { detail: [{ loc: ['body', field], type: code, input: 'NO-MOSTRAR', msg: 'NO-MOSTRAR', ctx: {} }] });
      expect(errorMessage(error, 'create')).not.toContain('NO-MOSTRAR');
    }
    expect(isUncertain(new ApiError('invalidResponse', '', 405))).toBe(false); expect(isUncertain(new ApiError('invalidResponse', '', 200))).toBe(true);
  });
});
