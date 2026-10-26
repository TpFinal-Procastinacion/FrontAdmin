import { describe, expect, it } from 'vitest';
import { apiErrorFromResponse } from '../../src/api/errors';

describe('SP-4: errores sin eco de secretos', () => {
  it('conserva solo ubicación y código de validación; descarta cuerpo, input, msg y ctx', () => {
    const secret = crypto.randomUUID();
    const error = apiErrorFromResponse(422, { detail: [{ loc: ['body', 'new_password'], type: 'string_too_short', input: secret, msg: secret, ctx: { secret } }] });
    expect(error.fieldErrors).toEqual([{ field: 'new_password', code: 'string_too_short' }]);
    expect(error.textDetail).toBe(false);
    expect(JSON.stringify(error)).not.toContain(secret);
    expect(String(error)).not.toContain(secret);
    expect(error).not.toHaveProperty('cause');
  });
  it('un detail textual se representa como indicador, nunca como texto recibido', () => {
    const secret = crypto.randomUUID();
    const error = apiErrorFromResponse(422, { detail: secret });
    expect(error.textDetail).toBe(true);
    expect(error.fieldErrors).toBeNull();
    expect(JSON.stringify(error)).not.toContain(secret);
  });
  it.each([[400, 'badRequest'], [409, 'conflict'], [401, 'unauthorized'], [403, 'forbidden'], [404, 'notFound'], [422, 'validation'], [503, 'server']])('%i se normaliza a %s', (status, kind) => {
    expect(apiErrorFromResponse(Number(status), {}).kind).toBe(kind);
  });
});
