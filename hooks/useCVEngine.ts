'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  getCVModelLoadError,
  getLoadedCVEngine,
  loadCVModel,
  resetCVModelLoader,
  type CocoSsdModel,
  type CVBackend,
} from '../lib/cv/model-loader';

export type CVHookStatus = 'idle' | 'loading' | 'ready' | 'error';

export function useCVEngine(autoLoad = false) {
  const existing = getLoadedCVEngine();
  const [status, setStatus] = useState<CVHookStatus>(existing ? 'ready' : 'idle');
  const [backend, setBackend] = useState<CVBackend | null>(existing?.backend ?? null);
  const [error, setError] = useState<string | null>(getCVModelLoadError());
  const [model, setModel] = useState<CocoSsdModel | null>(existing?.model ?? null);

  const initialize = useCallback(async () => {
    setStatus('loading');
    setError(null);

    try {
      const loaded = await loadCVModel();
      setModel(loaded.model);
      setBackend(loaded.backend);
      setStatus('ready');
      return loaded;
    } catch (err: unknown) {
      setModel(null);
      setBackend(null);
      setStatus('error');
      const message =
        err instanceof Error ? err.message : 'MODEL_UNAVAILABLE: CV model initialization failed.';
      setError(message);
      return null;
    }
  }, []);

  const retry = useCallback(async () => {
    resetCVModelLoader();
    return initialize();
  }, [initialize]);

  useEffect(() => {
    if (!autoLoad) return;
    let active = true;
    setStatus('loading');
    setError(null);

    loadCVModel()
      .then((loaded) => {
        if (!active) return;
        setModel(loaded.model);
        setBackend(loaded.backend);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (!active) return;
        setModel(null);
        setBackend(null);
        setStatus('error');
        setError(
          err instanceof Error
            ? err.message
            : 'MODEL_UNAVAILABLE: CV model initialization failed.'
        );
      });

    return () => {
      active = false;
    };
  }, [autoLoad]);

  return {
    status,
    backend,
    error,
    model,
    initialize,
    retry,
  };
}
