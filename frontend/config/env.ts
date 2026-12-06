// ==============================================================================
// env.ts - Centralized, Validated Frontend Runtime Configuration
// ==============================================================================
// Safe defaults prevent build halts and eliminate mandatory environment prompt modals.

export interface AppEnvConfig {
  appName: string;
  appVersion: string;
  apiBaseUrl: string;
  cvEngine: string;
  confidenceThreshold: number;
  iouThreshold: number;
  defaultCameraFps: number;
}

function parseNumber(val: string | undefined, defaultVal: number): number {
  if (!val) return defaultVal;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : defaultVal;
}

export const APP_CONFIG: AppEnvConfig = {
  appName: process.env.NEXT_PUBLIC_APP_NAME || 'SIGHTFORGE',
  appVersion: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
  apiBaseUrl: process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api/v1',
  cvEngine: process.env.NEXT_PUBLIC_CV_ENGINE || 'coco-ssd',
  confidenceThreshold: parseNumber(
    process.env.NEXT_PUBLIC_CV_CONFIDENCE || process.env.NEXT_PUBLIC_CV_CONFIDENCE_THRESHOLD,
    0.35
  ),
  iouThreshold: parseNumber(process.env.NEXT_PUBLIC_CV_IOU_THRESHOLD, 0.45),
  defaultCameraFps: parseNumber(process.env.NEXT_PUBLIC_DEFAULT_CAMERA_FPS, 30),
};
