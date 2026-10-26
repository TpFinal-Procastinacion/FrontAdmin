import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { server } from '../msw/server';
import { demoHandler } from '../msw/demographics-handlers';
import { renderApp, seedSession } from '../integration/renderApp';

describe('accesibilidad del alcance disponible de demografía', () => {
  it('regiones en orden, tabla equivalente, denominador explícito y tortas decorativas sin violaciones', async () => {
    seedSession(); renderApp();
    const section = await screen.findByRole('region', { name: 'Demografía y dispositivos' });
    const scope = within(section);
    const gender = within(scope.getByRole('region', { name: 'Género' }));
    await gender.findByRole('table');
    expect(scope.getAllByRole('region').filter(region => region.tagName === 'SECTION').map((region) => within(region).getByRole('heading').textContent)).toEqual(['Género', 'Usuarios por país', 'Edad promedio', 'Usuarios por marca de dispositivo']);
    const table = gender.getByRole('table');
    expect(table).toHaveAccessibleName(/Género.*usuarios sincronizados.*% del total/);
    expect(within(table).getAllByRole('columnheader')).toHaveLength(3);
    expect(within(table).getAllByRole('rowheader').map((cell) => cell.textContent)).toEqual(['Hombre', 'Mujer', 'No binario', 'No informado u otra respuesta']);
    expect([...table.querySelectorAll('th')].every((cell) => cell.hasAttribute('scope'))).toBe(true);
    expect(section.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(gender.getByRole('list', { name: 'Distribución de género' })).toBeInTheDocument();
    expect(gender.getByText(/Porcentajes sobre todos los usuarios sincronizados/)).toBeInTheDocument();
    expect(await axe(section)).toHaveNoViolations();
  });

  it('los reintentos siguen el orden visual y se activan con teclado sin alterar otro bloque', async () => {
    server.use(demoHandler('age/average', {}, { status: 500 }), demoHandler('gender', {}, { status: 500 }));
    seedSession(); renderApp();
    const section = await screen.findByRole('region', { name: 'Demografía y dispositivos' });
    const age = within(screen.getByRole('region', { name: 'Edad promedio' }));
    const gender = within(screen.getByRole('region', { name: 'Género' }));
    const first = await gender.findByRole('button', { name: 'Reintentar' });
    const second = await age.findByRole('button', { name: 'Reintentar' });
    expect(within(section).getAllByRole('button')).toEqual([first, second]);
    const user = userEvent.setup(); first.focus();
    await user.tab(); expect(within(section).getByRole('combobox', { name: 'País' })).toHaveFocus();
    await user.tab(); // detalle de países
    await user.tab(); // región desplazable del detalle (jsdom no oculta su tabIndex)
    await user.tab(); expect(second).toHaveFocus();
    first.focus();
    const ageAlert = age.getByRole('alert');
    server.use(demoHandler('gender', { labels: ['Mujer'], values: [1], percentages: [100] }));
    await user.keyboard('{Enter}'); await gender.findByRole('table');
    expect(age.getByRole('alert')).toBe(ageAlert);
    expect(await axe(section)).toHaveNoViolations();
  });
});
