/** Reglas de porcentaje por endpoint (data-model §4, research R7). */
export type PercentRule = 'twoDecimals' | 'roundingCause' | 'unconfirmed';

export const demoPercentRules = {
  gender: { rule: 'twoDecimals', reviewRef: 'docs/contrato-apiadmin.md#A13' },
  country: { rule: 'unconfirmed', reviewRef: 'specs/004-analiticas-demografia/contracts/analytics-api.md#DD3' },
} as const;

const percentFormatter = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2, minimumFractionDigits: 0 });

/** Hasta 2 decimales sin ceros finales, `es-AR`. */
export function formatPercent(value: number): string {
  return `${percentFormatter.format(value)} %`;
}

/**
 * Cantidad 0 → "0 %"; cantidad > 0 y porcentaje 0 → según la regla
 * (`twoDecimals` → "Menos de 0,01 %"; `unconfirmed` → "0 %" sin inventar
 * un umbral); en cualquier otro caso, `formatPercent`.
 */
export function formatPercentWithCount(count: number, pct: number, rule: PercentRule): string {
  if (count === 0) return '0 %';
  if (pct === 0) {
    if (rule === 'twoDecimals') return 'Menos de 0,01 %';
    return rule === 'roundingCause' ? '0 % por redondeo' : '0 %';
  }
  return formatPercent(pct);
}
