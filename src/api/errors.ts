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
    this.detail = '';
    this.fieldErrors = normalized?.fieldErrors ?? null;
    this.textDetail = normalized?.textDetail ?? false;
    this.status = status;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/** `detail` puede ser string o lista de objetos estilo FastAPI (`{ msg, loc }`). */
export function normalizeDetail(detail: unknown): string {
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && 'msg' in item) {
          return String((item as { msg: unknown }).msg);
        }
        return '';
      })
      .filter((s) => s !== '')
      .join('; ');
  }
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
  const detail =
    body && typeof body === 'object' && 'detail' in body
      ? (body as { detail: unknown }).detail : undefined;
  const identifier = (value: unknown): string | null => typeof value === 'string' && /^[a-zA-Z_][a-zA-Z0-9_.]{0,95}$/.test(value) ? value : null;
  const fieldErrors = Array.isArray(detail) ? detail.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const entry = item as Record<string, unknown>;
    return [{ field: Array.isArray(entry.loc) ? identifier(entry.loc.at(-1)) : null, code: identifier(entry.type) ?? 'validation_error' }];
  }) : null;
  return new ApiError(kindFromStatus(status), '', status, { fieldErrors, textDetail: typeof detail === 'string' });
}
