import { requestProtected, requestProtectedMutation } from '../api/client';
import { accountPath } from './account-rules';
import { parseAccounts, parseTarget, parseDeleted } from './adapters';
import type { AdminAccount, CreateBody, PatchEditBody, PatchResetBody } from './types';
const collection = '/api/admin/admins';
export const listAccounts = async (generation: number, signal: AbortSignal) => parseAccounts(await requestProtected(collection, { expectedGeneration: generation, signal }));
export const getAccount = async (account: AdminAccount, generation: number, signal: AbortSignal) => parseTarget(await requestProtected(accountPath(account), { expectedGeneration: generation, signal }), { username: account.username });
export const createAccount = async (body: CreateBody, generation: number) => parseTarget(await requestProtectedMutation(collection, { method: 'POST', body, expectedGeneration: generation, forbidden: 'caller' }), { username: body.username }, true);
export const patchAccount = async (account: AdminAccount, body: PatchEditBody | PatchResetBody, generation: number) => parseTarget(await requestProtectedMutation(accountPath(account), { method: 'PATCH', body, expectedGeneration: generation, forbidden: 'caller' }), account);
export async function deleteAccount(account: AdminAccount, generation: number) { parseDeleted(await requestProtectedMutation(accountPath(account), { method: 'DELETE', expectedGeneration: generation, forbidden: 'caller' }), account.username); }
