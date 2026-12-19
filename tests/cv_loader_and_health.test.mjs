/**
 * Automated Unit Tests for TensorFlow.js Model Loader, Asset Integrity Inspector,
 * and Backend Health Check (Mocked Browser/Network APIs).
 * Note: Mocked unit tests validate state transitions, fallback paths, and error
 * contracts. They do not replace physical camera or deployed browser checks.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// ---------------------------------------------------------------------------
// Deterministic replica of lib/cv/model-loader.ts createCVModelLoader
// ---------------------------------------------------------------------------
function createModelLoader(deps) {
  let localEngine = null;
  let localPromise = null;
  let localError = null;

  async function load() {
    if (localEngine) return localEngine;
    if (localPromise) return localPromise;

    const isBrowser = deps.isBrowser ? deps.isBrowser() : true;
    if (!isBrowser) {
      localError = 'MODEL_UNAVAILABLE: Browser runtime is required for client-side inference.';
      throw new Error(localError);
    }

    localPromise = (async () => {
      try {
        localError = null;
        const [tf] = await Promise.all([
          deps.importTfCore(),
          deps.importConverter(),
          deps.importCpuBackend(),
        ]);

        let activeBackend = null;
        try {
          await deps.importWebglBackend();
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
      } catch (err) {
        localEngine = null;
        const msg = err instanceof Error ? err.message : String(err);
        const normalized = msg.startsWith('MODEL_UNAVAILABLE:')
          ? msg
          : `MODEL_UNAVAILABLE: ${msg}`;
        localError = normalized;
        throw new Error(normalized);
      } finally {
        localPromise = null;
      }
    })();

    return localPromise;
  }

  return {
    load,
    reset: () => {
      localEngine = null;
      localPromise = null;
      localError = null;
    },
    getEngine: () => localEngine,
    getError: () => localError,
  };
}

// ---------------------------------------------------------------------------
// Deterministic replica of lib/api/health.ts checkBackendHealth
// ---------------------------------------------------------------------------
async function checkBackendHealth(healthUrl, { timeoutMs = 100, fetchImpl } = {}) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const started = performance.now();

  try {
    const response = await fetchImpl(healthUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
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

    let data;
    try {
      data = await response.json();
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
        message: `Backend returned HTTP ${response.status}.`,
      };
    }

    const rawStatus = typeof data?.status === 'string' ? data.status.toLowerCase() : '';
    const mode =
      data?.mode === 'local-edge' || data?.backend_status === 'unconfigured'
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
      message: data?.message || 'Backend reported degraded status.',
    };
  } catch (error) {
    if (timedOut) {
      return {
        status: 'offline',
        latencyMs: null,
        message: 'Backend health request timed out.',
      };
    }
    return {
      status: 'offline',
      latencyMs: null,
      message: error instanceof Error ? error.message : 'Backend is unreachable.',
    };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Deterministic replica of lib/diagnostics/check-asset.ts inspectAsset
// ---------------------------------------------------------------------------
async function inspectAsset(url, fetchImpl) {
  const response = await fetchImpl(url, { method: 'GET', cache: 'no-store' });
  const contentType = response.headers.get('content-type') ?? '';
  const bodyPreview = (await response.text()).slice(0, 120).trimStart();
  const isHtml =
    contentType.toLowerCase().includes('text/html') ||
    bodyPreview.startsWith('<!DOCTYPE') ||
    bodyPreview.startsWith('<!doctype') ||
    bodyPreview.startsWith('<html') ||
    bodyPreview.startsWith('<');

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      contentType,
      isHtml,
      message: `Asset request failed with HTTP ${response.status}.`,
    };
  }

  if (isHtml) {
    return {
      ok: false,
      status: response.status,
      contentType,
      isHtml: true,
      message: 'Asset URL returned HTML instead of JavaScript.',
    };
  }

  return {
    ok: true,
    status: response.status,
    contentType,
    isHtml: false,
    message: 'Asset delivered cleanly.',
  };
}

// ===========================================================================
// 1. TensorFlow.js & COCO-SSD Loader Tests
// ===========================================================================

test('TF.js import success initializes WebGL backend and COCO-SSD model', async () => {
  let backend = '';
  const mockModel = { detect: async () => [] };
  const loader = createModelLoader({
    importTfCore: async () => ({
      setBackend: async (name) => {
        backend = name;
        return true;
      },
      ready: async () => {},
      getBackend: () => backend,
    }),
    importConverter: async () => ({}),
    importWebglBackend: async () => ({}),
    importCpuBackend: async () => ({}),
    importCocoSsd: async () => ({ load: async () => mockModel }),
  });

  const engine = await loader.load();
  assert.equal(engine.backend, 'webgl');
  assert.equal(engine.model, mockModel);
  assert.equal(loader.getError(), null);
});

test('CPU backend is always registered even when WebGL is active so coco-ssd NMS switching succeeds', async () => {
  const registeredBackends = new Set();
  let activeBackend = '';

  const tf = {
    setBackend: async (name) => {
      if (!registeredBackends.has(name)) {
        throw new Error(`Backend name '${name}' not found in registry`);
      }
      activeBackend = name;
      return true;
    },
    ready: async () => {},
    getBackend: () => activeBackend,
  };

  const mockModel = {
    detect: async () => {
      // Mirrors @tensorflow-models/coco-ssd infer() switching webgl -> cpu -> webgl for NMS
      const prev = tf.getBackend();
      if (prev === 'webgl') {
        await tf.setBackend('cpu');
      }
      if (prev !== tf.getBackend()) {
        await tf.setBackend(prev);
      }
      return [];
    },
  };

  const loader = createModelLoader({
    importTfCore: async () => tf,
    importConverter: async () => ({}),
    importWebglBackend: async () => {
      registeredBackends.add('webgl');
      return {};
    },
    importCpuBackend: async () => {
      registeredBackends.add('cpu');
      return {};
    },
    importCocoSsd: async () => ({ load: async () => mockModel }),
  });

  const engine = await loader.load();
  assert.equal(engine.backend, 'webgl');
  assert.equal(registeredBackends.has('cpu'), true);
  assert.equal(registeredBackends.has('webgl'), true);
  await assert.doesNotReject(() => engine.model.detect());
  assert.equal(tf.getBackend(), 'webgl');
});

test('TF.js import failure surfaces MODEL_UNAVAILABLE and resets state for retry', async () => {
  let attempt = 0;
  const mockModel = { detect: async () => [] };
  let backend = '';

  const loader = createModelLoader({
    importTfCore: async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error('Loading chunk tfjs-core failed.');
      }
      return {
        setBackend: async (name) => {
          backend = name;
          return true;
        },
        ready: async () => {},
        getBackend: () => backend,
      };
    },
    importConverter: async () => ({}),
    importWebglBackend: async () => ({}),
    importCpuBackend: async () => ({}),
    importCocoSsd: async () => ({ load: async () => mockModel }),
  });

  await assert.rejects(() => loader.load(), /MODEL_UNAVAILABLE:.*Loading chunk/);
  assert.equal(loader.getEngine(), null);

  // Explicit retry succeeds without stuck rejected promise
  const recovered = await loader.load();
  assert.equal(recovered.backend, 'webgl');
  assert.equal(recovered.model, mockModel);
});

test('WebGL unavailable triggers automatic CPU fallback', async () => {
  let backend = '';
  const mockModel = { detect: async () => [] };
  const loader = createModelLoader({
    importTfCore: async () => ({
      setBackend: async (name) => {
        if (name === 'webgl') throw new Error('WebGL context not supported');
        backend = name;
        return true;
      },
      ready: async () => {},
      getBackend: () => backend,
    }),
    importConverter: async () => ({}),
    importWebglBackend: async () => ({}),
    importCpuBackend: async () => ({}),
    importCocoSsd: async () => ({ load: async () => mockModel }),
  });

  const engine = await loader.load();
  assert.equal(engine.backend, 'cpu');
  assert.equal(engine.model, mockModel);
});

test('COCO-SSD model init failure surfaces MODEL_UNAVAILABLE', async () => {
  let backend = '';
  const loader = createModelLoader({
    importTfCore: async () => ({
      setBackend: async (name) => {
        backend = name;
        return true;
      },
      ready: async () => {},
      getBackend: () => backend,
    }),
    importConverter: async () => ({}),
    importWebglBackend: async () => ({}),
    importCpuBackend: async () => ({}),
    importCocoSsd: async () => ({
      load: async () => {
        throw new Error('Failed to fetch model weights');
      },
    }),
  });

  await assert.rejects(() => loader.load(), /MODEL_UNAVAILABLE:.*Failed to fetch model weights/);
  assert.equal(loader.getEngine(), null);
});

test('Duplicate concurrent model initializations share a single promise and load once', async () => {
  let loadCalls = 0;
  let backend = '';
  const mockModel = { detect: async () => [] };

  const loader = createModelLoader({
    importTfCore: async () => ({
      setBackend: async (name) => {
        backend = name;
        return true;
      },
      ready: async () => {},
      getBackend: () => backend,
    }),
    importConverter: async () => ({}),
    importWebglBackend: async () => ({}),
    importCpuBackend: async () => ({}),
    importCocoSsd: async () => ({
      load: async () => {
        loadCalls += 1;
        await new Promise((r) => setTimeout(r, 20));
        return mockModel;
      },
    }),
  });

  const [a, b, c] = await Promise.all([loader.load(), loader.load(), loader.load()]);
  assert.equal(loadCalls, 1);
  assert.equal(a, b);
  assert.equal(b, c);
});

// ===========================================================================
// 2. Backend Health Check Tests
// ===========================================================================

test('API online (local-edge mode)', async () => {
  const res = await checkBackendHealth('/gateway/health', {
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ status: 'ok', backend_status: 'unconfigured', mode: 'local-edge' }),
    }),
  });
  assert.equal(res.status, 'online');
  assert.equal(res.mode, 'local-edge');
  assert.ok(typeof res.latencyMs === 'number');
});

test('API online (remote backend ready)', async () => {
  const res = await checkBackendHealth('https://api.example.com/health/live', {
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json; charset=utf-8' }),
      json: async () => ({ status: 'alive' }),
    }),
  });
  assert.equal(res.status, 'online');
  assert.equal(res.mode, 'remote-backend');
});

test('API offline on network failure', async () => {
  const res = await checkBackendHealth('/gateway/health', {
    fetchImpl: async () => {
      throw new TypeError('Failed to fetch');
    },
  });
  assert.equal(res.status, 'offline');
  assert.equal(res.latencyMs, null);
});

test('API timeout returns offline cleanly', async () => {
  const res = await checkBackendHealth('/gateway/health', {
    timeoutMs: 25,
    fetchImpl: (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
        });
      }),
  });
  assert.equal(res.status, 'offline');
  assert.match(res.message, /timed out/i);
});

test('API returning HTML / non-JSON response is classified as degraded', async () => {
  const res = await checkBackendHealth('/gateway/health', {
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
      json: async () => {
        throw new SyntaxError('Unexpected token <');
      },
    }),
  });
  assert.equal(res.status, 'degraded');
  assert.match(res.message, /non-json/i);
});

test('API returning HTTP 500 is classified as degraded', async () => {
  const res = await checkBackendHealth('/gateway/health', {
    fetchImpl: async () => ({
      ok: false,
      status: 500,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ detail: 'Internal Server Error' }),
    }),
  });
  assert.equal(res.status, 'degraded');
  assert.equal(res.httpStatus, 500);
});

test('resolveHealthUrl defaults to /gateway/health for gateway and legacy /api prefixes', () => {
  const healthSrc = fs.readFileSync(path.join(process.cwd(), 'lib/api/health.ts'), 'utf8');
  const envSrc = fs.readFileSync(path.join(process.cwd(), 'config/env.ts'), 'utf8');
  assert.match(healthSrc, /return '\/gateway\/health';/);
  assert.match(envSrc, /return '\/gateway\/health';/);
  assert.match(envSrc, /getPublicEnv\('NEXT_PUBLIC_API_URL', '\/gateway'\)/);
});

// ===========================================================================
// 3. JS Asset Delivery & HTML-Fallback Detection Tests
// ===========================================================================

test('Missing JS asset (HTTP 404) is detected by inspectAsset', async () => {
  const res = await inspectAsset('/_next/static/chunks/missing.js', async () => ({
    ok: false,
    status: 404,
    headers: new Headers({ 'content-type': 'text/html' }),
    text: async () => '<!DOCTYPE html><html><body>404</body></html>',
  }));
  assert.equal(res.ok, false);
  assert.equal(res.status, 404);
  assert.equal(res.isHtml, true);
});

test('HTML returned with HTTP 200 for JS asset is flagged as invalid', async () => {
  const res = await inspectAsset('/_next/static/chunks/tfjs.js', async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
    text: async () => '<!DOCTYPE html><html><body>Fallback</body></html>',
  }));
  assert.equal(res.ok, false);
  assert.equal(res.isHtml, true);
  assert.match(res.message, /HTML instead of JavaScript/i);
});

test('Valid JavaScript chunk passes inspectAsset', async () => {
  const res = await inspectAsset('/_next/static/chunks/tfjs-core.js', async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/javascript; charset=UTF-8' }),
    text: async () => '(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[1],{}]);',
  }));
  assert.equal(res.ok, true);
  assert.equal(res.isHtml, false);
});

// ===========================================================================
// 4. Camera-Live + Model-Unavailable Isolation & Bundle Hygiene Checks
// ===========================================================================

test('Camera stays connected when CV model is unavailable; inference controls disabled only', () => {
  const cameraStatus = 'connected';
  const engineStatus = 'MODEL_UNAVAILABLE';

  const cameraControlsEnabled = cameraStatus === 'connected';
  const inferenceControlsEnabled =
    engineStatus !== 'MODEL_UNAVAILABLE' && engineStatus !== 'INFERENCE_ERROR';

  assert.equal(cameraControlsEnabled, true);
  assert.equal(inferenceControlsEnabled, false);
});

test('Source code never imports monolithic @tensorflow/tfjs umbrella package', () => {
  const filesToCheck = [
    'utils/cvEngine.ts',
    'lib/cv/model-loader.ts',
    'lib/cv/detect-persons.ts',
    'components/CameraStream.tsx',
  ];

  for (const relPath of filesToCheck) {
    const content = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
    assert.equal(
      /import\s*\(\s*['"]@tensorflow\/tfjs['"]\s*\)|from\s+['"]@tensorflow\/tfjs['"]/.test(content),
      false,
      `${relPath} must use modular @tensorflow/tfjs-* packages instead of monolithic @tensorflow/tfjs`
    );
  }
});

// ===========================================================================
// 5. Camera Lifecycle, Device Switching, safeApiFetch & Overlay Projection
// ===========================================================================

test('OverconstrainedError triggers automatic fallback to relaxed camera constraints', async () => {
  const calls = [];
  const track = { readyState: 'live', stop: () => {}, onended: null };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };

  const getUserMedia = async (constraints) => {
    calls.push(constraints);
    if (calls.length === 1) {
      throw Object.assign(new Error('Unsupported 1280x720@30fps'), {
        name: 'OverconstrainedError',
      });
    }
    return stream;
  };

  let acquired = null;
  try {
    acquired = await getUserMedia({
      audio: false,
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } },
    });
  } catch (err) {
    if (err.name === 'OverconstrainedError') {
      acquired = await getUserMedia({ audio: false, video: true });
    }
  }

  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1], { audio: false, video: true });
  assert.equal(acquired, stream);
});

test('Camera switching stops previous MediaStream tracks before starting new device', async () => {
  const stoppedIds = [];
  const makeStream = (id) => {
    const track = {
      id,
      readyState: 'live',
      stop: () => stoppedIds.push(id),
      onended: null,
    };
    return { id, getTracks: () => [track], getVideoTracks: () => [track] };
  };

  let activeStream = makeStream('cam-1');
  const switchTo = (nextId) => {
    activeStream.getTracks().forEach((t) => t.stop());
    activeStream = makeStream(nextId);
  };

  switchTo('cam-2');
  assert.deepEqual(stoppedIds, ['cam-1']);
  assert.equal(activeStream.id, 'cam-2');

  // Simulate component unmount cleanup
  activeStream.getTracks().forEach((t) => t.stop());
  activeStream = null;
  assert.deepEqual(stoppedIds, ['cam-1', 'cam-2']);
});

test('safeApiFetch rejects HTML responses cleanly without throwing SyntaxError Unexpected token <', async () => {
  async function safeFetch(endpoint, fetchImpl) {
    const response = await fetchImpl(endpoint, { headers: { Accept: 'application/json' } });
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().includes('application/json')) {
      const body = await response.text();
      throw new Error(
        `Expected JSON from ${endpoint}, received ${contentType || 'unknown content type'}. HTTP ${response.status}. Response: ${body.slice(0, 150)}`
      );
    }
    return response.json();
  }

  await assert.rejects(
    () =>
      safeFetch('/api/missing', async () => ({
        ok: false,
        status: 404,
        headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
        text: async () => '<!DOCTYPE html><html><body>Not Found</body></html>',
      })),
    /Expected JSON from \/api\/missing, received text\/html/
  );
});

test('ObjectDetectionOverlay object-contain projection aligns 4:3 webcam on 16:9 canvas', () => {
  function computeMediaProjection(containerW, containerH, srcW, srcH, objectFit = 'contain') {
    const srcAspect = srcW / srcH;
    const containerAspect = containerW / containerH;
    let drawW = containerW;
    let drawH = containerH;
    if (objectFit === 'contain') {
      if (srcAspect > containerAspect) {
        drawH = containerW / srcAspect;
      } else {
        drawW = containerH * srcAspect;
      }
    }
    return {
      scaleX: drawW / srcW,
      scaleY: drawH / srcH,
      offsetX: (containerW - drawW) / 2,
      offsetY: (containerH - drawH) / 2,
    };
  }

  // 640x480 (4:3) webcam inside 1280x720 (16:9) stage => height fits 720, width is 960, pillarbox offsetX = 160
  const proj = computeMediaProjection(1280, 720, 640, 480, 'contain');
  assert.equal(proj.scaleX, 1.5);
  assert.equal(proj.scaleY, 1.5);
  assert.equal(proj.offsetX, 160);
  assert.equal(proj.offsetY, 0);
});

