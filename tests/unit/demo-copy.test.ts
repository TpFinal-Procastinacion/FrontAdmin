import { describe, expect, it } from 'vitest';
import { demoCopy, noUsersInCountry } from '../../src/analytics/demographics/copy';

describe('textos de demografía', () => {
  it('describe la población y evita términos internos y acciones de edición', () => {
    const text = Object.values(demoCopy).join('\n');
    expect(text).not.toMatch(/APIAdmin|\bETL\b|endpoint|Redis|Firestore|cach[eé]|\bTTL\b|avg_age|\blabels\b|\bvalues\b|percentages|\bSQL\b|\b[45]\d\d\b/i);
    expect(text).not.toMatch(/crear|editar|eliminar|exportar|todos los registrados/i);
    expect(demoCopy.population).toBe('Usuarios sincronizados');
    expect(noUsersInCountry('São Tomé')).toBe('Sin usuarios en São Tomé');
  });
});
