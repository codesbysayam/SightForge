import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const READY_HEADERS = {
  'Cache-Control': 'private, max-age=10',
};

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

/**
 * Readiness probe (/gateway/health/ready):
 * - Returns HTTP 200 when running in standalone browser-edge mode (no external backend required)
 *   OR when the configured external FastAPI backend reports healthy readiness.
 * - Returns HTTP 503 when an external backend IS explicitly configured but is unreachable or unhealthy.
 */
export async function GET() {
  const timestamp = new Date().toISOString();
  const configuredBackend = (
    process.env.BACKEND_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');

  if (!configuredBackend || configuredBackend.startsWith('/gateway') || configuredBackend.startsWith('/api')) {
    return NextResponse.json(
      {
        status: 'ready',
        mode: 'local-edge',
        checks: {
          frontend_api: 'ok',
          external_backend: 'not_configured',
        },
        timestamp,
      },
      { status: 200, headers: READY_HEADERS }
    );
  }

  const probeUrl = configuredBackend.endsWith('/api/v1')
    ? `${configuredBackend.replace(/\/api\/v1$/, '')}/health/ready`
    : `${configuredBackend}/health/ready`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch(probeUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });

    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.includes('application/json') || !res.ok) {
      return NextResponse.json(
        {
          status: 'not_ready',
          mode: 'remote-backend',
          checks: {
            frontend_api: 'ok',
            external_backend: `unhealthy_http_${res.status}`,
          },
          timestamp,
        },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    const body = (await res.json()) as { status?: string; checks?: Record<string, string> };
    const raw = (body?.status ?? '').toLowerCase();
    const backendReady = raw === 'ready' || raw === 'alive' || raw === 'ok';

    return NextResponse.json(
      {
        status: backendReady ? 'ready' : 'not_ready',
        mode: 'remote-backend',
        checks: {
          frontend_api: 'ok',
          external_backend: backendReady ? 'ok' : 'degraded',
          ...(body?.checks || {}),
        },
        timestamp,
      },
      { status: backendReady ? 200 : 503, headers: backendReady ? READY_HEADERS : NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      {
        status: 'not_ready',
        mode: 'remote-backend',
        checks: {
          frontend_api: 'ok',
          external_backend: 'unreachable',
        },
        timestamp,
      },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  } finally {
    clearTimeout(timer);
  }
}
