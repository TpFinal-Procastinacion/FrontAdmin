import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp, seedSession } from './renderApp';
import { server } from '../msw/server';
import { profileHandler } from '../msw/profile-handlers';
describe('005: secretos y matriz de limpieza', () => {
  it.each(['success', 'forbidden', 'validation', 'badRequest', 'server', 'network', 'invalidBody'])('%s no filtra contraseña ni eco del servidor fuera del formulario', async (mode) => {
    const secret = crypto.randomUUID(); const echo = crypto.randomUUID();
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    const logs = [vi.spyOn(console, 'log'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'error')];
    const push = vi.spyOn(history, 'pushState'); const replace = vi.spyOn(history, 'replaceState');
    const cookie = vi.spyOn(document, 'cookie', 'set'); const indexed = { open: vi.fn() }; vi.stubGlobal('indexedDB', indexed);
    const statuses: Record<string, number> = { forbidden: 403, validation: 422, badRequest: 400, server: 500 };
    const body = mode === 'success' ? { updated: 'root' } : mode === 'invalidBody' ? {} : { detail: [{ loc: ['body', 'new_password'], type: 'string_too_short', input: echo, msg: echo, ctx: { value: echo } }] };
    server.use(profileHandler('patch', 'password', body, { status: statuses[mode] ?? 200, network: mode === 'network' }));
    seedSession(); const { router, probe } = renderApp(['/perfil']); await screen.findByLabelText('Email');
    for (const label of ['Contraseña actual', 'Contraseña nueva', 'Confirmar contraseña nueva']) fireEvent.change(screen.getByLabelText(label), { target: { value: label === 'Contraseña actual' ? `${secret}old` : secret } });
    await userEvent.setup().click(screen.getAllByRole('button', { name: 'Mostrar contraseña' })[1]);
    const form = screen.getByRole('form', { name: 'Cambiar contraseña propia' });
    const submission = new Event('submit', { bubbles: true, cancelable: true }); fireEvent(form, submission); expect(submission.defaultPrevented).toBe(true);
    if (mode === 'success') await screen.findByText('Cambiaste tu contraseña. Ingresá nuevamente');
    else if (['network', 'server', 'invalidBody'].includes(mode)) await screen.findByText(/No pudimos confirmar si tu contraseña/);
    else await screen.findByRole('alert');
    const emitted = JSON.stringify({ writes: writes.mock.calls, logs: logs.map((log) => log.mock.calls), push: push.mock.calls, replace: replace.mock.calls, cookies: cookie.mock.calls, snapshot: probe.snapshot, profile: probe.profile });
    expect(emitted.includes(secret)).toBe(false); expect(emitted.includes(echo)).toBe(false); expect(indexed.open).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain(echo);
    if (mode !== 'success') {
      await userEvent.setup().click(screen.getByRole('link', { name: 'Inicio' }));
      await userEvent.setup().click(screen.getByRole('link', { name: 'Mi perfil' }));
      const current = await screen.findByLabelText('Contraseña actual');
      expect(current).toHaveValue(''); expect(current).toHaveAttribute('type', 'password');
      expect(screen.getAllByRole('button', { name: 'Mostrar contraseña' }).every((button) => button.getAttribute('aria-pressed') === 'false')).toBe(true);
    }
    expect(router.state.location.search).toBe('');
  });
});
