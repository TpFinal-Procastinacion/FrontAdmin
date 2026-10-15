import { requestJson } from '../client';
import { ApiError } from '../errors';

export interface LoginResult {
  accessToken: string;
  tokenType: 'bearer';
  expiresAt: number;
}

export function parseLoginResponse(data: unknown): LoginResult {
  if (!data || typeof data !== 'object') throw new ApiError('invalidResponse');
  const d = data as Record<string, unknown>;
  const token = d.access_token;
  const type = d.token_type;
  const exp = d.expires_at;
  if (
    typeof token !== 'string' ||
    token === '' ||
    typeof type !== 'string' ||
    type.toLowerCase() !== 'bearer' ||
    typeof exp !== 'number' ||
    !Number.isInteger(exp) ||
    exp <= 0
  ) {
    throw new ApiError('invalidResponse');
  }
  return { accessToken: token, tokenType: 'bearer', expiresAt: exp };
}

export async function login(
  username: string,
  password: string,
  timezone: string,
  signal?: AbortSignal,
): Promise<LoginResult> {
  const data = await requestJson('/api/admin/auth/login', {
    method: 'POST',
    body: { username, password, timezone },
    signal,
  });
  return parseLoginResponse(data);
}
