export type ApiErrorKind =
  | 'network'
  | 'unauthorized'
  | 'forbidden'
  | 'notFound'
  | 'validation'
  | 'conflict'
  | 'badRequest'
  | 'server'
  | 'invalidResponse'
  | 'aborted';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly detail: string;
  readonly fieldErrors: { field: string | null; code: string }[] | null;
  readonly textDetail: boolean;

  constructor(kind: ApiErrorKind, _detail = '', status?: number, normalized?: { fieldErrors: { field: string | null; code: string }[] | null; textDetail: boolean }) {
    super(`${kind}${status ? ` (${status})` : ''}`);
    void _detail;
    this.name = 'ApiError';
    this.kind = kind;
    // Compatibilidad de interfaz: jamás retener texto, cuerpo ni causa del servidor.
    this.detail = '';
    this.fieldErrors = normalized?.fieldErrors ?? null;
    this.textDetail = normalized?.textDetail ?? false;
    this.status = status;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/** Export histórico: el texto recibido ya no forma parte del error normalizado. */
export function normalizeDetail(_detail: unknown): string {
  void _detail;
  return '';
}

export function kindFromStatus(status: number): ApiErrorKind {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notFound';
  if (status === 422) return 'validation';
  if (status === 400) return 'badRequest';
  if (status === 409) return 'conflict';
  if (status >= 500) return 'server';
  return 'invalidResponse';
}

export function apiErrorFromResponse(status: number, body: unknown): ApiError {
  const detail: unknown =
    body && typeof body === 'object' && 'detail' in body
      ? (body as { detail: unknown }).detail : undefined;
  const identifier = (value: unknown): string | null => typeof value === 'string' && /^[a-zA-Z_][a-zA-Z0-9_.]{0,95}$/.test(value) ? value : null;
  const fieldErrors = Array.isArray(detail) ? detail.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const entry = item as Record<string, unknown>;
    const loc = entry.loc;
    return [{ field: Array.isArray(loc) ? identifier(loc.at(-1)) : null, code: identifier(entry.type) ?? 'validation_error' }];
  }) : null;
  return new ApiError(kindFromStatus(status), '', status, { fieldErrors, textDetail: typeof detail === 'string' });
}
