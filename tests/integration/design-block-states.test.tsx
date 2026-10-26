import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BlockState } from '../../src/components/analytics/BlockState';
import { MetricBlock } from '../../src/components/analytics/MetricBlock';
import { MetricValue } from '../../src/components/analytics/MetricValue';
import type { BlockView, SuccessSnapshot } from '../../src/analytics/types';
const snapshot: SuccessSnapshot = { scope: { adminId: 1, generation: 1, timezone: 'UTC' }, queryKey: 'simulated', selection: { metricId: 'M1' }, payload: { metricId: 'M1', totalUsers: 0 }, outcome: 'value', consultedAt: Date.now() };
describe('007: estados de analíticas distinguibles por texto y semántica', () => {
  const cases: { view: BlockView; role: 'status' | 'alert'; text: string; icon: string }[] = [
    { view: { status: 'idle', selection: { metricId: 'M1' } }, role: 'status', text: 'Consultando…', icon: 'info' },
    { view: { status: 'loading', selection: { metricId: 'M1' } }, role: 'status', text: 'Consultando…', icon: 'info' },
    { view: { status: 'ready', result: { ...snapshot, outcome: 'noData' } }, role: 'status', text: 'Sin datos para este rango', icon: 'info' },
    { view: { status: 'ready', result: { ...snapshot, outcome: 'empty' } }, role: 'status', text: 'Todavía no hay datos de uso de apps', icon: 'info' },
    { view: { status: 'error', selection: { metricId: 'M1' }, errorKind: 'network' }, role: 'alert', text: 'No se pudo conectar', icon: 'error' },
    { view: { status: 'stale', result: snapshot, errorKind: 'network' }, role: 'alert', text: 'Los datos pueden estar desactualizados', icon: 'warning' },
    { view: { status: 'invalidFilter', retainedPrevious: snapshot }, role: 'status', text: 'Resultado anterior:', icon: 'info' },
    { view: { status: 'pendingFilter', retainedPrevious: null }, role: 'status', text: 'Rango pendiente de consulta.', icon: 'info' },
  ];
  it.each(cases)('$view.status ofrece texto e icono sin depender del color', ({ view, role, text, icon }) => {
    render(<BlockState view={view} retry={vi.fn()} />); const state = screen.getByRole(role); expect(state).toHaveTextContent(text); expect(state.querySelector(`[data-icon="${icon}"]`)).toHaveAttribute('aria-hidden', 'true');
  });
  it('el bloque no disponible conserva su explicación y candado sin acciones', () => {
    const { container } = render(<BlockState view={{ status: 'unavailable', reason: 'P2' }} retry={vi.fn()} />);
    expect(screen.getByText('No disponible por ahora: el cálculo del promedio está en revisión')).toBeInTheDocument(); expect(container.querySelector('[data-icon="lock"]')).toBeInTheDocument(); expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('cero es un valor y el bloque en carga expone busy sin cifra provisional', () => {
    const { rerender } = render(<MetricBlock title="Registrados" view={{ status: 'ready', result: snapshot }} retry={vi.fn()}><MetricValue value={0} /></MetricBlock>);
    expect(screen.getByRole('status')).toHaveTextContent('0 usuarios'); expect(screen.queryByText('Sin datos')).not.toBeInTheDocument();
    rerender(<MetricBlock title="Registrados" view={{ status: 'loading', selection: { metricId: 'M1' } }} retry={vi.fn()} />);
    const block = screen.getByRole('region', { name: 'Registrados' }); expect(block).toHaveAttribute('aria-busy', 'true'); expect(within(block).getByRole('status')).toHaveTextContent('Consultando…'); expect(within(block).queryByText('0')).not.toBeInTheDocument();
  });
});
