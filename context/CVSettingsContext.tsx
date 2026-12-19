'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { publicConfig } from '../config/env';
import { apiRequest } from '../lib/api';
import { cvEngine } from '../utils/cvEngine';

export type CVPresetKey = 'high_recall' | 'balanced' | 'high_precision' | 'custom';

export type BackendSyncState = 'local_only' | 'syncing' | 'synced' | 'error';

export interface CVPresetDefinition {
  key: Exclude<CVPresetKey, 'custom'>;
  label: string;
  description: string;
  confidence: number;
  iou: number;
}

export const CV_PRESETS: readonly CVPresetDefinition[] = [
  {
    key: 'high_recall',
    label: 'High Recall',
    description: 'More detections in crowded or low-light frames',
    confidence: 0.25,
    iou: 0.55,
  },
  {
    key: 'balanced',
    label: 'Balanced',
    description: 'Default YOLOv8 / Edge detection balance',
    confidence: 0.35,
    iou: 0.45,
  },
  {
    key: 'high_precision',
    label: 'High Precision',
    description: 'Stricter filtering to reduce false positives',
    confidence: 0.65,
    iou: 0.35,
  },
] as const;

export const MIN_THRESHOLD = 0.05;
export const MAX_THRESHOLD = 0.95;

export function clampThreshold(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  const clamped = Math.max(MIN_THRESHOLD, Math.min(MAX_THRESHOLD, value));
  return Math.round(clamped * 100) / 100;
}

function detectPreset(confidence: number, iou: number): CVPresetKey {
  for (const preset of CV_PRESETS) {
    if (
      Math.abs(preset.confidence - confidence) < 0.005 &&
      Math.abs(preset.iou - iou) < 0.005
    ) {
      return preset.key;
    }
  }
  return 'custom';
}

export interface CVSettingsContextValue {
  confidenceThreshold: number;
  iouThreshold: number;
  defaultConfidence: number;
  defaultIou: number;
  activePreset: CVPresetKey;
  isDirty: boolean;
  lastUpdatedAt: number | null;
  backendSyncState: BackendSyncState;
  backendSyncError: string | null;
  setConfidenceThreshold: (value: number) => void;
  setIouThreshold: (value: number) => void;
  applyPreset: (presetKey: Exclude<CVPresetKey, 'custom'>) => void;
  resetDefaults: () => void;
}

const CVSettingsContext = createContext<CVSettingsContextValue | null>(null);

export function CVSettingsProvider({ children }: { children: React.ReactNode }) {
  const defaultConfidence = clampThreshold(publicConfig.confidence, 0.35);
  const defaultIou = clampThreshold(publicConfig.iouThreshold, 0.45);

  const [confidenceThreshold, setConfidenceState] = useState<number>(defaultConfidence);
  const [iouThreshold, setIouState] = useState<number>(defaultIou);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [backendSyncState, setBackendSyncState] = useState<BackendSyncState>('local_only');
  const [backendSyncError, setBackendSyncError] = useState<string | null>(null);

  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const hasMountedRef = useRef(false);

  // Immediately push threshold updates into the client CV engine on every change
  useEffect(() => {
    cvEngine.setParameters({
      confidence: confidenceThreshold,
      iou: iouThreshold,
    });
  }, [confidenceThreshold, iouThreshold]);

  // Debounced real-time sync to external FastAPI YOLOv8 backend when configured
  useEffect(() => {
    const backendBase = (publicConfig.backendUrl || '').trim().replace(/\/$/, '');
    if (!backendBase || backendBase.startsWith('/gateway') || backendBase.startsWith('/api')) {
      setBackendSyncState((prev) => (prev === 'local_only' ? prev : 'local_only'));
      setBackendSyncError((prev) => (prev === null ? prev : null));
      return;
    }

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }

    setBackendSyncState('syncing');
    setBackendSyncError(null);

    syncTimerRef.current = setTimeout(() => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const apiBase = backendBase.endsWith('/api/v1')
        ? backendBase
        : `${backendBase}/api/v1`;

      apiRequest<{ confidence: number; iou: number }>('cv/config', {
        baseUrl: apiBase,
        method: 'POST',
        timeoutMs: 5000,
        retries: 0,
        signal: controller.signal,
        body: JSON.stringify({
          confidence: confidenceThreshold,
          iou: iouThreshold,
        }),
      })
        .then(() => {
          if (!controller.signal.aborted) {
            setBackendSyncState('synced');
            setBackendSyncError(null);
          }
        })
        .catch((err: unknown) => {
          if (!controller.signal.aborted) {
            setBackendSyncState('error');
            setBackendSyncError(
              err instanceof Error ? err.message : 'Backend sync failed.'
            );
          }
        });
    }, 250);

    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
      }
    };
  }, [confidenceThreshold, iouThreshold]);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      abortControllerRef.current?.abort();
    };
  }, []);

  const setConfidenceThreshold = useCallback(
    (value: number) => {
      const next = clampThreshold(value, defaultConfidence);
      setConfidenceState(next);
      cvEngine.setConfidenceThreshold(next);
      setLastUpdatedAt(Date.now());
    },
    [defaultConfidence]
  );

  const setIouThreshold = useCallback(
    (value: number) => {
      const next = clampThreshold(value, defaultIou);
      setIouState(next);
      cvEngine.setIouThreshold(next);
      setLastUpdatedAt(Date.now());
    },
    [defaultIou]
  );

  const applyPreset = useCallback((presetKey: Exclude<CVPresetKey, 'custom'>) => {
    const preset = CV_PRESETS.find((p) => p.key === presetKey);
    if (!preset) return;
    setConfidenceState(preset.confidence);
    setIouState(preset.iou);
    cvEngine.setParameters({ confidence: preset.confidence, iou: preset.iou });
    setLastUpdatedAt(Date.now());
  }, []);

  const resetDefaults = useCallback(() => {
    setConfidenceState(defaultConfidence);
    setIouState(defaultIou);
    cvEngine.setParameters({ confidence: defaultConfidence, iou: defaultIou });
    setLastUpdatedAt(Date.now());
  }, [defaultConfidence, defaultIou]);

  const activePreset = useMemo(
    () => detectPreset(confidenceThreshold, iouThreshold),
    [confidenceThreshold, iouThreshold]
  );

  const isDirty =
    Math.abs(confidenceThreshold - defaultConfidence) >= 0.005 ||
    Math.abs(iouThreshold - defaultIou) >= 0.005;

  const value = useMemo<CVSettingsContextValue>(
    () => ({
      confidenceThreshold,
      iouThreshold,
      defaultConfidence,
      defaultIou,
      activePreset,
      isDirty,
      lastUpdatedAt,
      backendSyncState,
      backendSyncError,
      setConfidenceThreshold,
      setIouThreshold,
      applyPreset,
      resetDefaults,
    }),
    [
      confidenceThreshold,
      iouThreshold,
      defaultConfidence,
      defaultIou,
      activePreset,
      isDirty,
      lastUpdatedAt,
      backendSyncState,
      backendSyncError,
      setConfidenceThreshold,
      setIouThreshold,
      applyPreset,
      resetDefaults,
    ]
  );

  return (
    <CVSettingsContext.Provider value={value}>
      {children}
    </CVSettingsContext.Provider>
  );
}

export function useCVSettings(): CVSettingsContextValue {
  const ctx = useContext(CVSettingsContext);
  if (!ctx) {
    throw new Error('useCVSettings must be used within a CVSettingsProvider.');
  }
  return ctx;
}
