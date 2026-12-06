'use client';

export type CVBackend = 'webgl' | 'cpu';

export interface CocoSsdPrediction {
  bbox: [number, number, number, number];
  class: string;
  score: number;
}

export interface CocoSsdModel {
  detect(
    img: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
    maxNumBoxes?: number,
    minScore?: number
  ): Promise<CocoSsdPrediction[]>;
  dispose?: () => void;
}

export interface LoadedCVEngine {
  model: CocoSsdModel;
  backend: CVBackend;
}

export interface TfCoreLike {
  setBackend(backendName: string): Promise<boolean>;
  ready(): Promise<void>;
  getBackend(): string;
}

export interface CocoSsdModuleLike {
  load(config?: { base?: 'mobilenet_v1' | 'mobilenet_v2' | 'lite_mobilenet_v2' }): Promise<CocoSsdModel>;
}

export interface ModelLoaderDeps {
  importTfCore: () => Promise<TfCoreLike>;
  importConverter: () => Promise<unknown>;
  importWebglBackend: () => Promise<unknown>;
  importCpuBackend: () => Promise<unknown>;
  importCocoSsd: () => Promise<CocoSsdModuleLike>;
  isBrowser?: () => boolean;
}

const defaultDeps: ModelLoaderDeps = {
  // Modular TF.js imports keep each webpack chunk small (< 10 MB in dev, < 2 MB in prod)
  // and exclude unused tfjs-layers & tfjs-data packages that pushed the monolithic
  // @tensorflow/tfjs dev chunk (37.6 MB) past Cloud Run's 32 MiB HTTP/1.1 response limit.
  importTfCore: () => import('@tensorflow/tfjs-core'),
  importConverter: () => import('@tensorflow/tfjs-converter'),
  importWebglBackend: () => import('@tensorflow/tfjs-backend-webgl'),
  importCpuBackend: () => import('@tensorflow/tfjs-backend-cpu'),
  importCocoSsd: () => import('@tensorflow-models/coco-ssd'),
  isBrowser: () => typeof window !== 'undefined',
};

let engineInstance: LoadedCVEngine | null = null;
let enginePromise: Promise<LoadedCVEngine> | null = null;
let lastLoadError: string | null = null;

function formatLoaderError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error || 'Computer vision model initialization failed.');
}

/**
 * Create an isolated model loader instance (useful for deterministic unit tests).
 */
export function createCVModelLoader(deps: ModelLoaderDeps = defaultDeps) {
  let localEngine: LoadedCVEngine | null = null;
  let localPromise: Promise<LoadedCVEngine> | null = null;
  let localError: string | null = null;

  async function load(): Promise<LoadedCVEngine> {
    if (localEngine) {
      return localEngine;
    }

    if (localPromise) {
      return localPromise;
    }

    const isBrowser = deps.isBrowser ? deps.isBrowser() : typeof window !== 'undefined';
    if (!isBrowser) {
      const msg = 'MODEL_UNAVAILABLE: Browser runtime is required for client-side inference.';
      localError = msg;
      throw new Error(msg);
    }

    localPromise = (async () => {
      try {
        localError = null;

        // Always load tfjs-core, tfjs-converter, and tfjs-backend-cpu up front.
        // @tensorflow-models/coco-ssd explicitly switches from 'webgl' to 'cpu'
        // inside infer() to run nonMaxSuppression, so 'cpu' must ALWAYS be
        // registered in the TensorFlow.js backend registry even when WebGL is active.
        const [tf, _converter, cpuBackend] = await Promise.all([
          deps.importTfCore(),
          deps.importConverter(),
          deps.importCpuBackend(),
        ]);
        // Reference exports to prevent bundler side-effect elimination on .fesm.min.js
        void _converter;
        void cpuBackend;

        let activeBackend: CVBackend | null = null;

        // Prefer WebGL for GPU-accelerated browser inference
        try {
          const webglBackend = await deps.importWebglBackend();
          void webglBackend;
          const webglOk = await tf.setBackend('webgl');
          if (webglOk) {
            await tf.ready();
            if (tf.getBackend() === 'webgl') {
              activeBackend = 'webgl';
            }
          }
        } catch {
          activeBackend = null;
        }

        // Fall back to CPU backend if WebGL is unavailable or fails initialization
        if (!activeBackend) {
          const cpuOk = await tf.setBackend('cpu');
          await tf.ready();
          if (!cpuOk && tf.getBackend() !== 'cpu') {
            throw new Error('Failed to initialize both WebGL and CPU TensorFlow.js backends.');
          }
          activeBackend = 'cpu';
        }

        const cocoSsd = await deps.importCocoSsd();
        const model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });

        localEngine = { model, backend: activeBackend };
        return localEngine;
      } catch (error: unknown) {
        localEngine = null;
        const message = formatLoaderError(error);
        const normalized = message.startsWith('MODEL_UNAVAILABLE:')
          ? message
          : `MODEL_UNAVAILABLE: ${message}`;
        localError = normalized;
        throw new Error(normalized);
      } finally {
        localPromise = null;
      }
    })();

    return localPromise;
  }

  function reset(): void {
    localEngine = null;
    localPromise = null;
    localError = null;
  }

  return {
    load,
    reset,
    getEngine: () => localEngine,
    isLoading: () => localPromise !== null,
    getError: () => localError,
  };
}

const singletonLoader = createCVModelLoader(defaultDeps);

export async function loadCVModel(): Promise<LoadedCVEngine> {
  if (engineInstance) {
    return engineInstance;
  }
  if (enginePromise) {
    return enginePromise;
  }

  enginePromise = singletonLoader
    .load()
    .then((loaded) => {
      engineInstance = loaded;
      lastLoadError = null;
      return loaded;
    })
    .catch((err: unknown) => {
      engineInstance = null;
      lastLoadError = formatLoaderError(err);
      throw err;
    })
    .finally(() => {
      enginePromise = null;
    });

  return enginePromise;
}

export function getLoadedCVEngine(): LoadedCVEngine | null {
  return engineInstance;
}

export function isCVModelLoading(): boolean {
  return enginePromise !== null;
}

export function getCVModelLoadError(): string | null {
  return lastLoadError;
}

export function resetCVModelLoader(): void {
  engineInstance = null;
  enginePromise = null;
  lastLoadError = null;
  singletonLoader.reset();
}
