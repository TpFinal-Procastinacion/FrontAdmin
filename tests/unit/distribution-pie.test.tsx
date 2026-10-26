import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DistributionPie } from '../../src/components/analytics/demographics/DistributionPie';

const rows = [
  { sourceIndex: 0, raw: 'sin dato', label: 'No informado', count: 30, percentage: 30 },
  ...['Chile', 'Argentina', 'Perú', 'Brasil', 'Uruguay', 'Bolivia'].map((label, i) => ({
    sourceIndex: i + 1, raw: label, label, count: [10, 20, 15, 12, 8, 5][i], percentage: [10, 20, 15, 12, 8, 5][i],
  })),
];

describe('distribuciones de usuarios', () => {
  it('muestra solo los cinco países principales, conserva el total global e incluye el país faltante en la torta', () => {
    const { container } = render(<DistributionPie rows={rows} title="Top 5 de países" ranking />);
    const list = within(screen.getByRole('list', { name: 'Top 5 de países' }));
    expect(list.getAllByRole('listitem')).toHaveLength(5);
    expect(list.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '01Argentina20 usuarios20 %', '02Perú15 usuarios15 %', '03Brasil12 usuarios12 %',
      '04Chile10 usuarios10 %', '05Uruguay8 usuarios8 %',
    ]);
    expect(list.queryByText('No informado')).not.toBeInTheDocument();
    expect(container.querySelectorAll('svg path')).toHaveLength(7);
    expect(screen.getByText(/Sin país informado: 30 usuarios · 30 %/)).toBeInTheDocument();
  });

  it('suma todas las filas sin país en la nota sin modificar las categorías recibidas', () => {
    render(<DistributionPie rows={[rows[0], { ...rows[0], sourceIndex: 99, count: 5, percentage: 5 }, { ...rows[0], sourceIndex: 98, raw: '', count: 5, percentage: 5 }, { ...rows[1], count: 60, percentage: 60 }]} title="Países" ranking />);
    expect(screen.getByText(/Sin país informado: 40 usuarios · 40 %/)).toBeInTheDocument();
  });

  it('con un solo país usa una torta completa y un solo puesto; sin usuarios mantiene el gráfico vacío', () => {
    const { container, rerender } = render(<DistributionPie rows={[{ ...rows[1], count: 1, percentage: 100 }]} title="Países" ranking />);
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(1);
    expect(container.querySelector('circle')).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('NaN');
    rerender(<DistributionPie rows={[]} title="Países" ranking />);
    expect(screen.getByText('No hay países informados para armar el ranking.')).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('NaN');
  });
});
