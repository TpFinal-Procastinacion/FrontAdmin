import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { ESLint } from 'eslint';
import { expect, it } from 'vitest';
function sources(path: string): string[] { return readdirSync(path, { withFileTypes: true }).flatMap(item => item.isDirectory() ? sources(resolve(path, item.name)) : /\.tsx?$/.test(item.name) ? [readFileSync(resolve(path, item.name), 'utf8')] : []); }
it('gestión reutiliza cliente, email y sesión, sin persistir ni registrar secretos', () => {
  const text = sources(resolve('src/admins')).join('\n');
  expect(text).not.toMatch(/console\.|localStorage|sessionStorage|indexedDB|document\.cookie|\bfetch\s*\(/);
  expect(text).not.toMatch(/password_hash|bcrypt|devtools/);
  expect(readFileSync('src/admins/api.ts', 'utf8')).toContain("forbidden: 'caller'");
  expect(readFileSync('src/admins/account-rules.ts', 'utf8')).toContain("from '../profile/email-policy'");
});
it('lint rechaza console también en gestión', async () => {
  const results = await new ESLint().lintText('console.log("simulado");', { filePath: 'src/admins/lint-probe.ts' });
  expect(results[0].messages.some(message => message.ruleId === 'no-console')).toBe(true);
});
