// ==============================================================================
// config/env.ts - Validated Public Runtime Configuration (Browser-Safe Only)
// ==============================================================================
// Never add private API keys, database passwords, or signing secrets here.

function getPublicEnv(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value || fallback;
}

export function parseThreshold(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;

  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`Invalid ${name}. Expected a number between 0 and 1.`);
  }
  return value;
}

export function parseFacingMode(
  name: string,
  fallback: 'user' | 'environment'
): 'user' | 'environment' {
  const raw = process.env[name]?.trim().toLowerCase();
  if (!raw) return fallback;
  if (raw === 'user' || raw === 'environment') {
    return raw;
  }
  return fallback;
}

export function resolveHealthUrl(backendUrl?: string): string {
  const trimmed = (backendUrl || '').trim().replace(/\/$/, '');
  if (!trimmed || trimmed.startsWith('/gateway') || trimmed.startsWith('/api')) {
    return '/gateway/health';
  }
  return `${trimmed}/api/v1/health`;
}

export const publicConfig = {
  appName: getPublicEnv('NEXT_PUBLIC_APP_NAME', 'SIGHTFORGE'),
  appVersion: getPublicEnv('NEXT_PUBLIC_APP_VERSION', '1.0.0'),
  defaultCamera: parseFacingMode('NEXT_PUBLIC_DEFAULT_CAMERA', 'user'),
  cvEngine: getPublicEnv('NEXT_PUBLIC_CV_ENGINE', 'coco-ssd'),
  apiUrl: getPublicEnv('NEXT_PUBLIC_API_URL', '/gateway'),
  backendUrl: getPublicEnv('NEXT_PUBLIC_BACKEND_URL', ''),
  confidence: parseThreshold('NEXT_PUBLIC_CV_CONFIDENCE', 0.35),
  iouThreshold: parseThreshold('NEXT_PUBLIC_CV_IOU_THRESHOLD', 0.45),
} as const;

// Backwards-compatible alias for existing callers
export const APP_CONFIG = {
  appName: publicConfig.appName,
  appVersion: publicConfig.appVersion,
  defaultCamera: publicConfig.defaultCamera,
  apiBaseUrl: publicConfig.apiUrl,
  backendUrl: publicConfig.backendUrl,
  cvEngine: publicConfig.cvEngine,
  confidenceThreshold: publicConfig.confidence,
  iouThreshold: publicConfig.iouThreshold,
  defaultCameraFps: 30,
} as const;
