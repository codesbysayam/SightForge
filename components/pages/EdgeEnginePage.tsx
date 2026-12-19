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
          icon: <CheckCircle2 size={18} className="text-[#38BDF8]" />,
        };
      case 'INITIALIZING':
        return {
          label: 'Loading',
          detail: 'Loading pre-bundled modular TensorFlow.js runtime and model weights.',
          tone: 'warning' as const,
          icon: <Loader2 size={18} className="text-[#F59E0B] animate-spin" />,
        };
      case 'CAMERA_BLOCKED':
        return {
          label: 'Standby',
          detail:
            'Waiting for local hardware camera permission or static demo selection in Live Cameras.',
          tone: 'default' as const,
          icon: <VideoOff size={18} className="text-[#94A3B8]" />,
        };
      case 'INFERENCE_ERROR':
        return {
          label: 'Inference error',
          detail: cvError || 'A frame inference error occurred. Retry engine initialization.',
          tone: 'danger' as const,
          icon: <AlertTriangle size={18} className="text-[#F43F5E]" />,
        };
      case 'MODEL_UNAVAILABLE':
      default:
        return {
          label: 'Unavailable',
          detail: cvError || 'The browser CV model failed to load. Retry initialization below.',
          tone: 'danger' as const,
          icon: <AlertTriangle size={18} className="text-[#F43F5E]" />,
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
    <div className="space-y-6">
      <PageHeader
        kicker="07 · Edge Engine · Diagnostics"
        title="Edge Engine"
        accentText="diagnostics."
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
        className="sf-panel sf-kpi-strip overflow-hidden"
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
          valueTone={liveLatencyMs > 0 ? 'warning' : 'default'}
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
              <Cpu size={15} className="text-[#F59E0B]" />
              <h2 className="text-sm font-bold text-[#F8FAFC]">Model and execution</h2>
            </div>
            {statusMeta.icon}
          </div>

          <dl className="divide-y divide-[rgba(226,232,240,0.08)] text-xs">
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#CBD5E1] shrink-0">Active model</dt>
              <dd className="font-mono font-semibold text-[#F8FAFC] text-right break-words min-w-0">
                {cvFrame.model !== 'uninitialized'
                  ? cvFrame.model
                  : 'coco-ssd:lite_mobilenet_v2'}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#CBD5E1] shrink-0">Engine label</dt>
              <dd className="font-medium text-[#F8FAFC] text-right break-words min-w-0">
                {engineLabel}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#CBD5E1] shrink-0">Model availability</dt>
              <dd
                className={`font-semibold text-right min-w-0 ${
                  isModelReady
                    ? 'text-[#38BDF8]'
                    : isModelInitializing
                    ? 'text-[#F59E0B]'
                    : cvError
                    ? 'text-[#FDA4AF]'
                    : 'text-[#CBD5E1]'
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
              <dt className="text-[#CBD5E1] shrink-0">Tracker algorithm</dt>
              <dd className="font-mono text-[#F8FAFC] text-right min-w-0">
                Per-camera Person-Only Velocity IoU
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#CBD5E1] shrink-0">Pose estimation</dt>
              <dd className="text-[#94A3B8] text-right min-w-0">
                Requires optional Python YOLOv8-Pose
              </dd>
            </div>
          </dl>
        </section>

        <section className="sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div className="flex items-center gap-2">
              <Layers size={15} className="text-[#38BDF8]" />
              <h2 className="text-sm font-bold text-[#F8FAFC]">Frame processing pipeline</h2>
            </div>
            <span className="text-[11px] font-mono text-[#94A3B8]">Atomic state</span>
          </div>

          <dl className="divide-y divide-[rgba(226,232,240,0.08)] text-xs">
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#CBD5E1] shrink-0">Selected source</dt>
              <dd className="font-semibold text-[#F8FAFC] truncate min-w-0 text-right">
                {activeCameraName}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#CBD5E1] shrink-0">Source type and camera state</dt>
              <dd className="font-mono text-[#F8FAFC] text-right break-words min-w-0">
                {activeSourceType} · {cameraStatus}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#CBD5E1] shrink-0">Latest monotonic frame ID</dt>
              <dd className="font-mono tabular-nums font-semibold text-[#F8FAFC] text-right min-w-0">
                {cvFrame.frame_id > 0 ? `#${cvFrame.frame_id}` : 'Idle'}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#CBD5E1] shrink-0">Last frame timestamp</dt>
              <dd className="font-mono tabular-nums text-[#F8FAFC] text-right min-w-0">
                {formattedTimestamp}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#CBD5E1] shrink-0">Stale frame expiry</dt>
              <dd
                className={`font-semibold text-right min-w-0 ${
                  isStale ? 'text-[#FDA4AF]' : 'text-[#38BDF8]'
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
          <div className="p-2 rounded-[8px] bg-[#F59E0B]/14 border border-[#F59E0B]/35 text-[#F59E0B] shrink-0">
            <ShieldCheck size={17} />
          </div>
          <div className="space-y-1 text-xs">
            <h2 className="text-sm font-bold text-[#F8FAFC]">
              Decoupled local inference and node health
            </h2>
            <p className="text-[#CBD5E1] leading-relaxed">
              {statusMeta.detail} Current node probe:{' '}
              <span className="font-mono font-semibold text-[#F8FAFC]">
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
          <span>{isCheckingApi ? 'Probing...' : 'Re-check node'}</span>
        </Button>
      </section>
    </div>
  );
}
