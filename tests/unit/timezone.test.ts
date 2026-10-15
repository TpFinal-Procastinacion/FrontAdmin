import { afterEach, describe, expect, it, vi } from 'vitest';
import { getBrowserTimezone, normalizeTimezone } from '../../src/session/timezone';

describe('normalizeTimezone', () => {
  it('mapea alias conocidos', () => {
    expect(normalizeTimezone('America/Buenos_Aires')).toBe('America/Argentina/Buenos_Aires');
    expect(normalizeTimezone('Asia/Calcutta')).toBe('Asia/Kolkata');
  });
  it('deja intactas las zonas canónicas', () => {
    expect(normalizeTimezone('America/Argentina/Cordoba')).toBe('America/Argentina/Cordoba');
    expect(normalizeTimezone('UTC')).toBe('UTC');
  });
});

describe('getBrowserTimezone', () => {
  afterEach(() => vi.restoreAllMocks());

  const mockZone = (timeZone: unknown) =>
    vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue({ resolvedOptions: () => ({ timeZone }) } as Intl.DateTimeFormat);

  it('normaliza el alias del navegador', () => {
    mockZone('America/Buenos_Aires');
    expect(getBrowserTimezone()).toBe('America/Argentina/Buenos_Aires');
  });
  it('sin zona → null (sin fallback silencioso)', () => {
    mockZone('');
    expect(getBrowserTimezone()).toBeNull();
  });
  it('si Intl falla → null', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('x');
    });
    expect(getBrowserTimezone()).toBeNull();
  });
});
