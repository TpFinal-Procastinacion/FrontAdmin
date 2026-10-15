export type ApiErrorKind =
  | 'network'
  | 'unauthorized'
  | 'forbidden'
  | 'notFound'
  | 'validation'
  | 'server'
  | 'invalidResponse'
  | 'aborted';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly detail: string;

  constructor(kind: ApiErrorKind, detail = '', status?: number) {
    super(`${kind}${status ? ` (${status})` : ''}`);
    this.name = 'ApiError';
    this.kind = kind;
    this.detail = detail;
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
  if (status === 422 || status === 400) return 'validation';
  if (status >= 500) return 'server';
  return 'invalidResponse';
}

export function apiErrorFromResponse(status: number, body: unknown): ApiError {
  const detail =
    body && typeof body === 'object' && 'detail' in body
      ? normalizeDetail((body as { detail: unknown }).detail)
      : '';
  return new ApiError(kindFromStatus(status), detail, status);
}
