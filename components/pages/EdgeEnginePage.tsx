'use client';

import React from 'react';
import {
  Cpu,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  VideoOff,
  ArrowRight,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import type { EngineDiagnosticsSnapshot } from '../CameraStream';
import type { BackendHealth } from '../../lib/api/health';

export interface EdgeEnginePageProps {
  snapshot: EngineDiagnosticsSnapshot;
  apiHealth: BackendHealth | null;
  isCheckingApi: boolean;
  onRetryEngine: () => void;
  onRecheckApi: () => void;
  onOpenLiveCameras: () => void;
}

export default function EdgeEnginePage({
  snapshot,
  apiHealth,
  isCheckingApi,
  onRetryEngine,
  onRecheckApi,
  onOpenLiveCameras,
}: EdgeEnginePageProps) {
  const {
    cvFrame,
    droppedFrameCount,
    isStale,
    isModelReady,
    isModelInitializing,
    cvError,
    engineStatus,
    engineLabel,
    liveFps,
    liveLatencyMs,
    activeCameraName,
    activeSourceType,
    cameraStatus,
  } = snapshot;

  const statusMeta = (() => {
    switch (engineStatus) {
      case 'READY':
        return {
          label: 'Ready',
          detail: 'Modular TensorFlow.js & COCO-SSD Lite initialized and processing frames.',
          tone: 'text-[#24633C]',
          icon: <CheckCircle2 size={18} className="text-[#42845A]" />,
        };
      case 'INITIALIZING':
        return {
          label: 'Initializing',
          detail: 'Loading pre-bundled modular TensorFlow.js runtime and model weights.',
          tone: 'text-[#705500]',
          icon: <Loader2 size={18} className="text-[#E8B900] animate-spin" />,
        };
      case 'CAMERA_BLOCKED':
        return {
          label: 'Standby',
          detail:
            'Waiting for local hardware camera permission or static demo selection in Live Cameras.',
          tone: 'text-[#555B53]',
          icon: <VideoOff size={18} className="text-[#858A81]" />,
        };
      case 'INFERENCE_ERROR':
        return {
          label: 'Inference Error',
          detail: cvError || 'A frame inference error occurred. Retry engine initialization.',
          tone: 'text-[#9B2242]',
          icon: <AlertTriangle size={18} className="text-[#CE7186]" />,
        };
      case 'MODEL_UNAVAILABLE':
      default:
        return {
          label: 'Model Unavailable',
          detail: cvError || 'The browser CV model failed to load. Retry initialization below.',
          tone: 'text-[#9B2242]',
          icon: <AlertTriangle size={18} className="text-[#CE7186]" />,
        };
    }
  })();

  const formattedTimestamp =
    cvFrame.timestamp > 0
      ? new Date(cvFrame.timestamp).toLocaleTimeString([], {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : 'No frames processed yet';

  return (
    <div className="max-w-5xl space-y-6">
      {/* Editorial Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#858A81] tracking-[0.04em]">
            System / Inference Diagnostics
          </div>
          <h1 className="text-[30px] sm:text-[36px] font-extrabold tracking-[-0.03em] text-[#191B18] leading-[1.08]">
            Edge Engine
          </h1>
          <p className="text-sm text-[#555B53]">
            Live browser inference engine state, execution backend, monotonic frame integrity,
            and recovery controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRetryEngine}
            className="sf-button sf-button--secondary"
          >
            <RefreshCw size={14} />
            <span>Retry CV engine</span>
          </button>
          <button
            type="button"
            onClick={onOpenLiveCameras}
            className="sf-button sf-button--primary"
          >
            <span>Open live cameras</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Engine Summary Strip */}
      <section
        aria-label="Edge engine status summary"
        className="sf-panel grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 sm:divide-x divide-[#EAECE5] overflow-hidden"
      >
        <div className="p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Runtime state</div>
          <div className={`sf-kpi-lg text-[26px] ${statusMeta.tone}`}>
            {statusMeta.label}
          </div>
          <div className="text-[11px] font-mono text-[#858A81]">{engineStatus}</div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Inference device</div>
          <div className="sf-kpi-lg text-[26px] text-[#191B18]">
            {cvFrame.device !== 'none' ? cvFrame.device.toUpperCase() : 'Pending'}
          </div>
          <div className="text-[11px] text-[#858A81]">WebGL with CPU fallback</div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Processing latency</div>
          <div className="sf-kpi-lg text-[26px] text-[#2B527A]">
            {liveLatencyMs > 0 ? `${liveLatencyMs} ms` : '-- ms'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#858A81]">
            {liveFps !== null ? `${liveFps} measured FPS` : 'Awaiting live frames'}
          </div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Dropped stale frames</div>
          <div className="sf-kpi-lg text-[26px] text-[#191B18]">{droppedFrameCount}</div>
          <div className="text-[11px] text-[#858A81]">Out-of-order / wrong stream</div>
        </div>
      </section>

      {/* Error Alert Callout if Present */}
      {cvError && (
        <div
          role="alert"
          className="p-4 rounded-[14px] bg-[#FBECEF] border border-[#CE7186]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#7D1A35]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-[#CE7186]" />
            <div>
              <div className="font-semibold text-[#191B18]">Observed engine error</div>
              <p className="mt-0.5 leading-relaxed break-words">{cvError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetryEngine}
            className="sf-button bg-[#9B2242] hover:bg-[#7F1B36] text-white shrink-0"
          >
            <RefreshCw size={13} />
            <span>Re-initialize model</span>
          </button>
        </div>
      )}

      {/* Two-Column Detailed Inspection Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Model & Execution Details */}
        <section className="sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div className="flex items-center gap-2">
              <Cpu size={15} className="text-[#705500]" />
              <h2 className="text-sm font-bold text-[#191B18]">Model &amp; execution</h2>
            </div>
            {statusMeta.icon}
          </div>

          <dl className="divide-y divide-[#EAECE5] text-xs">
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Active model</dt>
              <dd className="font-mono font-semibold text-[#191B18]">
                {cvFrame.model !== 'uninitialized'
                  ? cvFrame.model
                  : 'coco-ssd:lite_mobilenet_v2'}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Engine label</dt>
              <dd className="font-medium text-[#191B18]">{engineLabel}</dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Model availability</dt>
              <dd
                className={`font-semibold ${
                  isModelReady
                    ? 'text-[#24633C]'
                    : isModelInitializing
                    ? 'text-[#705500]'
                    : cvError
                    ? 'text-[#9B2242]'
                    : 'text-[#555B53]'
                }`}
              >
                {isModelReady
                  ? 'Loaded in browser memory'
                  : isModelInitializing
                  ? 'Loading bundles...'
                  : cvError
                  ? 'Unavailable'
                  : 'Lazy-loaded on first frame'}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Tracker algorithm</dt>
              <dd className="font-mono text-[#191B18]">Per-camera Greedy IoU</dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Pose estimation</dt>
              <dd className="text-[#858A81]">Requires optional Python YOLOv8-Pose</dd>
            </div>
          </dl>
        </section>

        {/* Frame Pipeline Integrity */}
        <section className="sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div className="flex items-center gap-2">
              <Layers size={15} className="text-[#42845A]" />
              <h2 className="text-sm font-bold text-[#191B18]">Frame processing pipeline</h2>
            </div>
            <span className="text-[11px] font-mono text-[#858A81]">Atomic state</span>
          </div>

          <dl className="divide-y divide-[#EAECE5] text-xs">
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Selected source</dt>
              <dd className="font-semibold text-[#191B18] truncate">{activeCameraName}</dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Source type &amp; camera state</dt>
              <dd className="font-mono text-[#191B18]">
                {activeSourceType} · {cameraStatus}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Latest monotonic frame ID</dt>
              <dd className="font-mono tabular-nums font-semibold text-[#191B18]">
                {cvFrame.frame_id > 0 ? `#${cvFrame.frame_id}` : 'Idle'}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Last frame timestamp</dt>
              <dd className="font-mono tabular-nums text-[#191B18]">{formattedTimestamp}</dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Stale frame expiry</dt>
              <dd
                className={`font-semibold ${
                  isStale ? 'text-[#9B2242]' : 'text-[#24633C]'
                }`}
              >
                {isStale ? 'Expired (>5s without frame)' : 'Healthy (5000 ms guard)'}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Local CV & Remote API Independence Panel */}
      <section className="sf-panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-[10px] bg-[#EAF0F7] text-[#2B527A] shrink-0">
            <ShieldCheck size={17} />
          </div>
          <div className="space-y-1 text-xs">
            <h2 className="text-sm font-bold text-[#191B18]">
              Decoupled local inference &amp; API health
            </h2>
            <p className="text-[#555B53] leading-relaxed">
              {statusMeta.detail} Current API probe:{' '}
              <span className="font-mono font-semibold text-[#191B18]">
                {apiHealth
                  ? `${apiHealth.status.toUpperCase()} — ${apiHealth.message}`
                  : 'Checking...'}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRecheckApi}
          disabled={isCheckingApi}
          className="sf-button sf-button--secondary shrink-0"
        >
          <RefreshCw size={13} className={isCheckingApi ? 'animate-spin' : ''} />
          <span>{isCheckingApi ? 'Probing...' : 'Re-check API'}</span>
        </button>
      </section>
    </div>
  );
}
