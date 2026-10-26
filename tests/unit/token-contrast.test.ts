import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
const css = readFileSync('src/styles/tokens.css', 'utf8');
const tokens = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[\da-f]{6})\s*;/gi)].map(match => [match[1], match[2]]));
function luminance(hex: string) {
  const rgb = hex.slice(1).match(/../g)!.map(channel => parseInt(channel, 16) / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
}
function contrast(a: string, b: string) { const values = [luminance(a), luminance(b)].sort((x, y) => y - x); return (values[0] + .05) / (values[1] + .05); }
describe('007: contraste de pares del documento de diseño', () => {
  const textPairs = [
    ...['bg', 'surface', 'surface-sunken'].flatMap(bg => [['text', bg], ['text-muted', bg], ['accent', bg]]),
    ['primary-contrast', 'accent'], ['primary-contrast', 'accent-hover'], ['primary-contrast', 'error'], ['primary-contrast', 'error-hover'],
    ['text', 'accent-soft'], ['accent-soft-text', 'accent-soft'], ['error', 'error-bg'], ['error', 'surface'], ['error', 'bg'],
    ['warning', 'warning-bg'], ['success', 'success-bg'], ['info', 'info-bg'], ['disabled', 'disabled-bg'],
  ];
  it.each(textPairs)('texto %s sobre %s cumple AA', (foreground, background) => {
    const fg = tokens[`color-${foreground}`]; const bg = tokens[`color-${background}`];
    expect(fg, foreground).toBeDefined(); expect(bg, background).toBeDefined(); expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it.each([
    ...['surface', 'bg', 'surface-sunken'].map(bg => ['border-control', bg]),
    ['warning-border', 'bg'], ['success-border', 'bg'], ['info-border', 'bg'], ['focus', 'bg'], ['focus', 'surface'],
  ])('componente %s sobre %s cumple 3:1', (foreground, background) => {
    const fg = tokens[`color-${foreground}`]; const bg = tokens[`color-${background}`];
    expect(fg).toBeDefined(); expect(bg).toBeDefined(); expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3);
  });
  it('documenta por qué se reemplaza el acento celeste anterior', () => { expect(contrast('#8fd3f4', '#fbf6e9')).toBeLessThan(3); expect(contrast('#ffffff', '#8fd3f4')).toBeLessThan(4.5); });
});
