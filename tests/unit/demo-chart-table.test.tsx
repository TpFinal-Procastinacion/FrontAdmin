import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HorizontalBarChart } from '../../src/components/analytics/HorizontalBarChart';
import { DataTable } from '../../src/components/analytics/DataTable';

describe('barras y tabla compartidas con distribuciones', () => {
  const rows = [
    { sourceIndex: 0, label: 'Repetida', value: 2, valueText: '2 usuarios', secondaryText: '20 %' },
    { sourceIndex: 1, label: 'Repetida', value: 8, valueText: '8 usuarios', secondaryText: '80 %' },
  ];
  it('dimensiona por cantidad desde cero, conserva etiquetas repetidas y muestra porcentaje', () => {
    const { container } = render(<HorizontalBarChart rows={rows} />);
    expect(screen.getByText('2 usuarios — 20 %')).toBeInTheDocument();
    expect(screen.getAllByText('Repetida')).toHaveLength(2);
    expect(container.querySelector('[style="width: 25%;"]')).not.toBeNull();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
  it('máximo cero no divide y la tabla tiene caption, encabezados y mismo orden', () => {
    const { container } = render(<><HorizontalBarChart rows={[{ ...rows[0], value: 0 }]} /><DataTable rows={rows} caption="Distribución — usuarios — % del total" labelHeader="Categoría" valueHeader="Usuarios" secondaryHeader="% del total" /></>);
    expect(container.querySelector('[style="width: 0%;"]')).not.toBeNull();
    const table = screen.getByRole('table', { name: 'Distribución — usuarios — % del total' });
    expect(within(table).getAllByRole('rowheader')).toHaveLength(2);
    expect(within(table).getAllByRole('columnheader')).toHaveLength(3);
    expect(within(table).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['2 usuarios', '20 %', '8 usuarios', '80 %']);
    expect([...table.querySelectorAll('th')].every((th) => th.hasAttribute('scope'))).toBe(true);
  });
});
