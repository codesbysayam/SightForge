export type BackendHealthStatus = 'online' | 'offline' | 'degraded';

export type BackendHealth = {
  status: BackendHealthStatus;
  latencyMs: number | null;
  message: string;
  mode?: 'local-edge' | 'remote-backend';
  httpStatus?: number;
};

export interface CheckBackendHealthOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

export function resolveHealthUrl(configuredApiUrl?: string): string {
  const raw = (configuredApiUrl ?? '/gateway').trim().replace(/\/$/, '');
  if (!raw || raw === '/gateway' || raw === '/api') {
    return '/gateway/health';
  }

  // Prevent browser mixed-content failures when an HTTPS deployment has a stale localhost API URL
  if (typeof window !== 'undefined') {
    const isHttpsPage = window.location.protocol === 'https:';
    const isLocalHostPage =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const isInsecureLocalTarget = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(raw);
    if (isHttpsPage && !isLocalHostPage && isInsecureLocalTarget) {
      return '/gateway/health';
    }
  }

  if (raw.endsWith('/health') || raw.endsWith('/health/live') || raw.endsWith('/health/ready')) {
    return raw;
  }

  return `${raw}/health`;
}

export async function checkBackendHealth(
  healthUrl: string,
  options: CheckBackendHealthOptions = {}
): Promise<BackendHealth> {
  const { timeoutMs = 8000, fetchImpl = fetch, signal: callerSignal } = options;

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

  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const started = performance.now();

  try {
    const response = await fetchImpl(healthUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal: controller.signal,
    });

    const latencyMs = Math.round(performance.now() - started);
    const contentType = (response.headers.get('content-type') ?? '').toLowerCase();

    if (!contentType.includes('application/json')) {
      return {
        status: 'degraded',
        latencyMs,
        httpStatus: response.status,
        message: 'Backend returned a non-JSON response.',
      };
    }

    let data: Record<string, unknown>;
    try {
      const parsed: unknown = await response.json();
      if (!parsed || typeof parsed !== 'object') {
        return {
          status: 'degraded',
          latencyMs,
          httpStatus: response.status,
          message: 'Backend returned an empty or invalid JSON payload.',
        };
      }
      data = parsed as Record<string, unknown>;
    } catch {
      return {
        status: 'degraded',
        latencyMs,
        httpStatus: response.status,
        message: 'Backend returned malformed JSON.',
      };
    }

    if (!response.ok) {
      return {
        status: 'degraded',
        latencyMs,
        httpStatus: response.status,
        message:
          response.status === 429
            ? 'Health check rate-limited (HTTP 429). Wait a moment before retrying.'
            : `Backend returned HTTP ${response.status}.`,
      };
    }

    const rawStatus = typeof data.status === 'string' ? data.status.toLowerCase() : '';
    const backendStatus =
      typeof data.backend_status === 'string' ? data.backend_status.toLowerCase() : '';
    const mode =
      data.mode === 'local-edge' || backendStatus === 'unconfigured'
        ? 'local-edge'
        : 'remote-backend';

    if (rawStatus === 'alive' || rawStatus === 'ready' || rawStatus === 'ok') {
      return {
        status: 'online',
        latencyMs,
        httpStatus: response.status,
        mode,
        message:
          mode === 'local-edge'
            ? 'Gateway service online (Local Edge mode).'
            : 'Backend is reachable.',
      };
    }

    return {
      status: 'degraded',
      latencyMs,
      httpStatus: response.status,
      mode,
      message:
        typeof data.message === 'string' && data.message.trim()
          ? data.message
          : backendStatus === 'unreachable'
          ? 'Frontend API online, but configured remote backend is unreachable.'
          : 'Backend reported degraded status.',
    };
  } catch (error: unknown) {
    if (timedOut) {
      return {
        status: 'offline',
        latencyMs: null,
        message: 'Backend health request timed out.',
      };
    }

    if (error instanceof Error && error.name === 'AbortError') {
      return {
        status: 'offline',
        latencyMs: null,
        message: 'Backend health request was aborted.',
      };
    }

    return {
      status: 'offline',
      latencyMs: null,
      message: error instanceof Error ? error.message : 'Backend is unreachable.',
    };
  } finally {
    clearTimeout(timeout);
    if (callerSignal) {
      callerSignal.removeEventListener('abort', onCallerAbort);
    }
  }
}
