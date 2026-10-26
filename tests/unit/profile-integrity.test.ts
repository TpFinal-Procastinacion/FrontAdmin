import { describe, expect, it } from 'vitest';
const profile = import.meta.glob('../../src/profile/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const api = import.meta.glob('../../src/api/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
describe('integridad del perfil y cliente', () => {
  it('no guarda secretos, usa consola ni incorpora caché o bases', () => {
    const text = Object.values(profile).join('\n');
    expect(text).not.toMatch(/\b(?:localStorage|sessionStorage|indexedDB)\s*[.[]|document\.cookie|console\s*\./);
    expect(text).not.toMatch(/from ['"][^'"]*(?:firebase|postgres|redis|query|devtools)/i);
    expect(Object.values(api).join('\n')).not.toMatch(/console\s*\./);
  });
  it('los cuerpos de escritura contienen solo los campos permitidos y la excepción 403 pertenece a contraseña', () => {
    const source = Object.entries(profile).find(([path]) => path.endsWith('/api.ts'))?.[1] ?? '';
    expect(source).toContain('body: { email: toRequestValue(email) }');
    expect(source).toContain('body: { current_password: current, new_password: next }');
    expect(source.match(/forbidden: 'caller'/g)).toHaveLength(1);
    expect(source).not.toMatch(/body:\s*\{[^}]*\b(?:username|admin_id|confirm|password_hash)\b/);
  });
});
