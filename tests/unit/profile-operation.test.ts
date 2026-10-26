import { describe, expect, it } from 'vitest';
import { operationIsCurrent, operationReducer } from '../../src/profile/operation';
import type { OperationState } from '../../src/profile/types';
describe('operaciones independientes con identidad', () => {
  const op = { generation: 1, adminId: 2, opId: 3 };
  it('bloquea segundo envío y descarta settle de otro opId', () => {
    const pending = operationReducer({ kind: 'idle' }, { type: 'submit', op });
    expect(operationReducer(pending, { type: 'submit', op: { ...op, opId: 4 } })).toBe(pending);
    expect(operationReducer(pending, { type: 'settle', op: { ...op, opId: 2 }, result: { kind: 'success' } })).toBe(pending);
    expect(operationReducer(pending, { type: 'settle', op, result: { kind: 'success' } })).toEqual({ kind: 'success' });
  });
  it.each<Exclude<OperationState, { kind: 'submitting' }>>([{ kind: 'success' }, { kind: 'fieldError', field: 'email', code: 'fixed' }, { kind: 'error', error: 'client' }, { kind: 'uncertain', cause: 'network' }, { kind: 'uncertain', cause: 'invalidBody' }, { kind: 'idle' }])('resuelve $kind sin efectos de red', (result) => {
    expect(operationReducer({ kind: 'submitting', op }, { type: 'settle', op, result })).toEqual(result);
  });
  it('lee el snapshot vigente desde una referencia', () => {
    let generation = 1;
    const current = () => ({ status: 'authenticated' as const, generation, adminId: 2, timezone: 'UTC', rol: 'Admin' as const, expiresAt: Date.now() + 60000, sessionAbortSignal: new AbortController().signal });
    expect(operationIsCurrent(op, current, 3)).toBe(true); generation++;
    expect(operationIsCurrent(op, current, 3)).toBe(false);
  });
});
