import { describe, expect, it } from 'vitest';
import { ApiError, apiErrorFromResponse, kindFromStatus, normalizeDetail } from '../../src/api/errors';

describe('normalizeDetail', () => {
  it('descarta texto recibido', () => expect(normalizeDetail('hola')).toBe(''));
  it('lista de objetos con msg', () =>
    expect(normalizeDetail([{ msg: 'a' }, { msg: 'b' }])).toBe(''));
  it('lista de strings', () => expect(normalizeDetail(['a', 'b'])).toBe(''));
  it('otros tipos → vacío', () => {
    expect(normalizeDetail(undefined)).toBe('');
    expect(normalizeDetail(42)).toBe('');
  });
});

describe('kindFromStatus', () => {
  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'notFound'],
    [422, 'validation'],
    [500, 'server'],
    [503, 'server'],
    [418, 'invalidResponse'],
  ])('%i → %s', (status, kind) => expect(kindFromStatus(status)).toBe(kind));
});

describe('apiErrorFromResponse', () => {
  it('extrae detail string', () => {
    const e = apiErrorFromResponse(401, { detail: 'No autenticado' });
    expect(e).toBeInstanceOf(ApiError);
    expect(e.kind).toBe('unauthorized');
    expect(e.detail).toBe('');
    expect(e.textDetail).toBe(true);
    expect(e.status).toBe(401);
  });
  it('extrae detail lista (422)', () => {
    expect(apiErrorFromResponse(422, { detail: [{ msg: 'timezone inválida' }] }).detail).toBe('');
  });
  it('cuerpo sin detail', () => expect(apiErrorFromResponse(500, null).detail).toBe(''));
});
