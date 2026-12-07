import { API_BASE_URL } from '@/utils/constants';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function attemptTokenRefresh(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuthRefresh?: boolean;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { body, headers, skipAuthRefresh = false, ...rest } = options;

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const isBinaryBody =
    (typeof Blob !== 'undefined' && body instanceof Blob) ||
    (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer);
  const requestHeaders: Record<string, string> = {
    ...(isFormData || isBinaryBody ? {} : { 'Content-Type': 'application/json' }),
    ...(headers as Record<string, string> | undefined),
  };

  const requestInit: RequestInit = {
    ...rest,
    credentials: 'include',
    headers: requestHeaders,
    body:
      body === undefined
        ? undefined
        : isFormData || isBinaryBody
          ? (body as BodyInit)
          : JSON.stringify(body),
  };

  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  let response = await fetch(url, requestInit);

  if (response.status === 401 && !skipAuthRefresh && !path.includes('/api/auth/refresh')) {
    const refreshed = await attemptTokenRefresh();
    if (refreshed) {
      response = await fetch(url, requestInit);
    }
  }

  if (!response.ok) {
    let message = response.statusText || 'Request failed';
    let code = `HTTP_${response.status}`;

    try {
      const errorData = (await response.json()) as {
        message?: string;
        error?: string;
        code?: string;
      };
      message = errorData.message || errorData.error || message;
      code = errorData.code || code;
    } catch {
      // Response is not JSON; keep default status message
    }

    throw new ApiError(response.status, message, code);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return (await response.json()) as T;
  }

  return (await response.text()) as unknown as T;
}
