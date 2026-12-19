import { publicConfig } from '@/config/env';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly payload?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiRequestOptions extends RequestInit {
  timeoutMs?: number;
  baseUrl?: string;
  retries?: number;
}

const TRANSIENT_STATUS_CODES = new Set([502, 503, 504]);

function resolveApiBase(override?: string): string {
  const raw = (override ?? publicConfig.apiUrl ?? '/gateway').trim();
  return raw.replace(/\/$/, '');
}

async function parseJsonStrict(response: Response, endpoint: string): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.toLowerCase().includes('application/json');

  if (!isJson) {
    const body = await response.text();
    throw new ApiError(
      `Expected JSON from ${endpoint}, received ${contentType || 'unknown content type'}. HTTP ${response.status}. Response: ${body.slice(0, 150)}`,
      response.status
    );
  }

  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(
      `API returned malformed JSON from ${endpoint} (HTTP ${response.status}).`,
      response.status
    );
  }
}

/**
 * Shared JSON-safe fetch helper that validates Content-Type and HTTP status
 * before calling JSON.parse so HTML fallback pages never surface raw `Unexpected token '<'` errors.
 */
export async function safeApiFetch<T>(
  endpoint: string,
  options: RequestInit & { timeoutMs?: number; fetchImpl?: typeof fetch } = {}
): Promise<T> {
  const { timeoutMs = 15000, fetchImpl = fetch, signal: callerSignal, headers, ...rest } = options;

  const controller = new AbortController();
  let timedOut = false;

  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchImpl(endpoint, {
      ...rest,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(rest.body && !(rest.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...headers,
      },
    });

    const data = await parseJsonStrict(response, endpoint);

    if (!response.ok) {
      const detail =
        data && typeof data === 'object' && 'detail' in data
          ? String((data as { detail: unknown }).detail)
          : data && typeof data === 'object' && 'message' in data
          ? String((data as { message: unknown }).message)
          : `API request failed: HTTP ${response.status}`;
      throw new ApiError(detail, response.status, data);
    }

    return data as T;
  } catch (error: unknown) {
    if (error instanceof ApiError) throw error;
    if (timedOut) throw new Error('API request timed out.');
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('API request was cancelled.');
    }
    throw new Error(error instanceof Error ? error.message : 'API connection failed.');
  } finally {
    clearTimeout(timer);
    if (callerSignal) {
      callerSignal.removeEventListener('abort', onCallerAbort);
    }
  }
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    timeoutMs = 15000,
    baseUrl,
    retries,
    signal: callerSignal,
    headers,
    ...fetchOptions
  } = options;

  const method = (fetchOptions.method || 'GET').toUpperCase();
  const maxRetries = retries ?? (method === 'GET' || method === 'HEAD' ? 1 : 0);

  const base = resolveApiBase(baseUrl);
  const normalizedPath = path.replace(/^\//, '');
  const endpoint = base ? `${base}/${normalizedPath}` : `/${normalizedPath}`;

  let attempt = 0;

  while (true) {
    try {
      return await safeApiFetch<T>(endpoint, {
        ...fetchOptions,
        timeoutMs,
        signal: callerSignal,
        headers,
      });
    } catch (error: unknown) {
      if (callerSignal?.aborted) {
        throw error;
      }

      if (error instanceof ApiError && error.status === 429) {
        throw error;
      }

      if (
        error instanceof ApiError &&
        TRANSIENT_STATUS_CODES.has(error.status) &&
        attempt < maxRetries
      ) {
        attempt += 1;
        await new Promise((r) => setTimeout(r, 250 * attempt));
        if (callerSignal?.aborted) throw error;
        continue;
      }

      if (
        !(error instanceof ApiError) &&
        !(error instanceof Error && (error.message.includes('timed out') || error.message.includes('cancelled'))) &&
        attempt < maxRetries
      ) {
        attempt += 1;
        await new Promise((r) => setTimeout(r, 250 * attempt));
        if (callerSignal?.aborted) throw error;
        continue;
      }

      throw error;
    }
  }
}

export interface ApiHealthResponse {
  status: 'ok' | 'degraded' | 'unavailable';
  frontend_api: 'ok';
  backend_status: 'ok' | 'degraded' | 'unreachable' | 'unconfigured';
  mode?: 'local-edge' | 'remote-backend';
  backend_checks?: Record<string, string>;
  message?: string;
  timestamp: string;
}

export async function checkApiHealth(signal?: AbortSignal): Promise<ApiHealthResponse> {
  return apiRequest<ApiHealthResponse>('health', {
    method: 'GET',
    timeoutMs: 6000,
    retries: 0,
    signal,
  });
}
