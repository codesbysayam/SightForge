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
import { PageHeader, MetricCard, ErrorState, Button } from '../ui';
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
          label: 'Model ready',
          detail: 'Modular TensorFlow.js and COCO-SSD Lite initialized and processing frames.',
          tone: 'green' as const,
          icon: <CheckCircle2 size={18} className="text-[#397B50]" />,
        };
      case 'INITIALIZING':
        return {
          label: 'Loading',
          detail: 'Loading pre-bundled modular TensorFlow.js runtime and model weights.',
          tone: 'warning' as const,
          icon: <Loader2 size={18} className="text-[#E7B900] animate-spin" />,
        };
      case 'CAMERA_BLOCKED':
        return {
          label: 'Standby',
          detail:
            'Waiting for local hardware camera permission or static demo selection in Live Cameras.',
          tone: 'default' as const,
          icon: <VideoOff size={18} className="text-[#788178]" />,
        };
      case 'INFERENCE_ERROR':
        return {
          label: 'Inference error',
          detail: cvError || 'A frame inference error occurred. Retry engine initialization.',
          tone: 'danger' as const,
          icon: <AlertTriangle size={18} className="text-[#B94747]" />,
        };
      case 'MODEL_UNAVAILABLE':
      default:
        return {
          label: 'Unavailable',
          detail: cvError || 'The browser CV model failed to load. Retry initialization below.',
          tone: 'danger' as const,
          icon: <AlertTriangle size={18} className="text-[#B94747]" />,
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
      <PageHeader
        kicker="System / Inference Diagnostics"
        title="Edge Engine"
        description="Live browser inference engine state, execution backend, monotonic frame integrity, and recovery controls."
        actions={
          <>
            <Button variant="secondary" onClick={onRetryEngine}>
              <RefreshCw size={14} />
              <span>Retry CV engine</span>
            </Button>
            <Button variant="primary" onClick={onOpenLiveCameras}>
              <span>Open live cameras</span>
              <ArrowRight size={14} />
            </Button>
          </>
        }
      />

      <section
        aria-label="Edge engine status summary"
        className="sf-panel grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 sm:divide-x divide-[#EAECE6] overflow-hidden"
      >
        <MetricCard
          label="Runtime state"
          value={statusMeta.label}
          caption={engineStatus}
          valueTone={statusMeta.tone}
        />

        <MetricCard
          label="Inference device"
          value={cvFrame.device !== 'none' ? cvFrame.device.toUpperCase() : 'Not initialized'}
          caption="WebGL with CPU fallback"
        />

        <MetricCard
          label="Processing latency"
          value={liveLatencyMs > 0 ? `${liveLatencyMs} ms` : 'Not measured'}
          caption={liveFps !== null ? `${liveFps} measured FPS` : 'Awaiting live frames'}
          valueTone={liveLatencyMs > 0 ? 'blue' : 'default'}
        />

        <MetricCard
          label="Dropped stale frames"
          value={droppedFrameCount}
          caption="Out-of-order or wrong stream"
        />
      </section>

      {cvError && (
        <ErrorState
          title="Observed engine error"
          message={cvError}
          retryLabel="Re-initialize model"
          onRetry={onRetryEngine}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div className="flex items-center gap-2">
              <Cpu size={15} className="text-[#A66E12]" />
              <h2 className="text-sm font-bold text-[#1D241E]">Model and execution</h2>
            </div>
            {statusMeta.icon}
          </div>

          <dl className="divide-y divide-[#EAECE6] text-xs">
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#586258]">Active model</dt>
              <dd className="font-mono font-semibold text-[#1D241E]">
                {cvFrame.model !== 'uninitialized'
                  ? cvFrame.model
                  : 'coco-ssd:lite_mobilenet_v2'}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#586258]">Engine label</dt>
              <dd className="font-medium text-[#1D241E]">{engineLabel}</dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#586258]">Model availability</dt>
              <dd
                className={`font-semibold ${
                  isModelReady
                    ? 'text-[#245736]'
                    : isModelInitializing
                    ? 'text-[#A66E12]'
                    : cvError
                    ? 'text-[#B94747]'
                    : 'text-[#586258]'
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
              <dt className="text-[#586258]">Tracker algorithm</dt>
              <dd className="font-mono text-[#1D241E]">Per-camera Greedy IoU</dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#586258]">Pose estimation</dt>
              <dd className="text-[#788178]">Requires optional Python YOLOv8-Pose</dd>
            </div>
          </dl>
        </section>

        <section className="sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div className="flex items-center gap-2">
              <Layers size={15} className="text-[#397B50]" />
              <h2 className="text-sm font-bold text-[#1D241E]">Frame processing pipeline</h2>
            </div>
            <span className="text-[11px] font-mono text-[#788178]">Atomic state</span>
          </div>

          <dl className="divide-y divide-[#EAECE6] text-xs">
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#586258]">Selected source</dt>
              <dd className="font-semibold text-[#1D241E] truncate">{activeCameraName}</dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#586258]">Source type and camera state</dt>
              <dd className="font-mono text-[#1D241E]">
                {activeSourceType} · {cameraStatus}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#586258]">Latest monotonic frame ID</dt>
              <dd className="font-mono tabular-nums font-semibold text-[#1D241E]">
                {cvFrame.frame_id > 0 ? `#${cvFrame.frame_id}` : 'Idle'}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#586258]">Last frame timestamp</dt>
              <dd className="font-mono tabular-nums text-[#1D241E]">{formattedTimestamp}</dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#586258]">Stale frame expiry</dt>
              <dd
                className={`font-semibold ${
                  isStale ? 'text-[#B94747]' : 'text-[#245736]'
                }`}
              >
                {isStale ? 'Expired (>5s without frame)' : 'Healthy (5000 ms guard)'}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="sf-panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-[10px] bg-[#EDF3F9] text-[#2A4E73] shrink-0">
            <ShieldCheck size={17} />
          </div>
          <div className="space-y-1 text-xs">
            <h2 className="text-sm font-bold text-[#1D241E]">
              Decoupled local inference and API health
            </h2>
            <p className="text-[#586258] leading-relaxed">
              {statusMeta.detail} Current API probe:{' '}
              <span className="font-mono font-semibold text-[#1D241E]">
                {apiHealth
                  ? `${apiHealth.status.toUpperCase()}: ${apiHealth.message}`
                  : 'Checking...'}
              </span>
            </p>
          </div>
        </div>

        <Button
          variant="secondary"
          onClick={onRecheckApi}
          disabled={isCheckingApi}
          className="shrink-0"
        >
          <RefreshCw size={13} className={isCheckingApi ? 'animate-spin' : ''} />
          <span>{isCheckingApi ? 'Probing...' : 'Re-check API'}</span>
        </Button>
      </section>
    </div>
  );
}
