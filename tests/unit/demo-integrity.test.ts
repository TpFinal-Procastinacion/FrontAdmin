import { describe, expect, it } from 'vitest';

const sources = import.meta.glob('../../src/analytics/demographics/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const components = import.meta.glob('../../src/components/analytics/demographics/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('integridad del alcance parcial de 004', () => {
  it('no persiste analíticas, accede a bases ni habilita métricas por entorno', () => {
    const text = Object.values(sources).join('\n');
    expect(text).not.toMatch(/\b(?:localStorage|sessionStorage|indexedDB)\s*[.[]/);
    expect(text).not.toMatch(/import\.meta\.env|\b(?:fetch|XMLHttpRequest)\s*\(/);
    expect(text).not.toMatch(/from ['"][^'"]*(?:firebase|postgres|redis)/i);
  });
  it('no registra dispositivos ni infiere marcas', () => {
    const text = [...Object.values(sources), ...Object.values(components)].join('\n');
    expect(text).not.toMatch(/['"]\/api\/admin\/analytics\/(?:devices|brands)/);
    expect(text).not.toMatch(/Samsung|Motorola|Galaxy|Android|manufacturer|\.platform\b|\.model\b/);
  });
  it('solo valida coherencia dentro de una distribución como defensa adicional', () => {
    const common = Object.entries(sources).find(([name]) => name.endsWith('/adapters/common.ts'))?.[1];
    expect(common).toContain('defensa adicional');
    for (const [path, source] of Object.entries(sources)) {
      if (path.endsWith('/adapters/common.ts')) continue;
      expect(source, path).not.toMatch(/\.reduce\s*\(|count\s*\/|percentage\s*\//);
    }
  });
});
