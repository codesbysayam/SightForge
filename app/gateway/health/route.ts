import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const HEALTH_HEADERS = {
  'Cache-Control': 'private, max-age=10',
};

export async function GET() {
  const timestamp = new Date().toISOString();
  const configuredBackend = (
    process.env.BACKEND_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');

  // If no external FastAPI backend is configured (browser-local edge mode), report honestly
  if (!configuredBackend || configuredBackend.startsWith('/gateway') || configuredBackend.startsWith('/api')) {
    return NextResponse.json(
      {
        status: 'ok',
        frontend_api: 'ok',
        backend_status: 'unconfigured',
        mode: 'local-edge',
        message: 'Gateway service online (Local Edge mode).',
        timestamp,
      },
      { status: 200, headers: HEALTH_HEADERS }
    );
  }

  // Probe the real backend /health/ready endpoint with a tight timeout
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
    if (!contentType.includes('application/json')) {
      return NextResponse.json(
        {
          status: 'degraded',
          frontend_api: 'ok',
          backend_status: 'degraded',
          mode: 'remote-backend',
          backend_http_status: res.status,
          message: 'Configured backend returned a non-JSON response.',
          timestamp,
        },
        { status: 200, headers: HEALTH_HEADERS }
      );
    }

    if (!res.ok) {
      return NextResponse.json(
        {
          status: 'degraded',
          frontend_api: 'ok',
          backend_status: 'degraded',
          mode: 'remote-backend',
          backend_http_status: res.status,
          message: `Configured backend returned HTTP ${res.status}.`,
          timestamp,
        },
        { status: 200, headers: HEALTH_HEADERS }
      );
    }

    const body = (await res.json()) as {
      status?: string;
      checks?: Record<string, string>;
    };

    const raw = (body?.status ?? '').toLowerCase();
    const backendOk = raw === 'ready' || raw === 'alive' || raw === 'ok';
    const backendStatus = backendOk ? 'ok' : 'degraded';

    return NextResponse.json(
      {
        status: backendOk ? 'ok' : 'degraded',
        frontend_api: 'ok',
        backend_status: backendStatus,
        mode: 'remote-backend',
        backend_checks: body?.checks,
        message: backendOk
          ? 'Backend is reachable and ready.'
          : 'Configured backend reported degraded status.',
        timestamp,
      },
      { status: 200, headers: HEALTH_HEADERS }
    );
  } catch {
    return NextResponse.json(
      {
        status: 'degraded',
        frontend_api: 'ok',
        backend_status: 'unreachable',
        mode: 'remote-backend',
        message: 'Gateway service is online, but configured remote backend is unreachable.',
        timestamp,
      },
      { status: 200, headers: HEALTH_HEADERS }
    );
  } finally {
    clearTimeout(timer);
  }
}
