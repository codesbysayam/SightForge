'use client';

import React from 'react';
import { ArrowUpRight, Camera, Cpu, SlidersHorizontal, Activity } from 'lucide-react';
import ProductStory from '../overview/ProductStory';
import { MetricCard, StatusBadge, type StatusTone } from '../ui';
import type { CVEngineStatus } from '../../utils/cvEngine';
import type { BackendHealth } from '../../lib/api/health';
import type { ActivityEvent, CameraData } from '../CameraStream';
import type { CameraStatus } from '../../hooks/useCamera';

export interface OverviewPageProps {
  activeCameraCount: number;
  totalCameraCount: number;
  totalTracks: number;
  hasValidInference: boolean;
  liveLatencyMs: number;
  engineStatus: CVEngineStatus;
  engineLabel: string;
  apiHealth: BackendHealth | null;
  cameras: CameraData[];
  webcamStatus: CameraStatus;
  recentEvents: ActivityEvent[];
  onInspectCamera: (cameraId: string) => void;
  onOpenLiveCameras: () => void;
  onOpenSettings: () => void;
  onOpenEdgeEngine: () => void;
  onOpenActivityLog: () => void;
}

export default function OverviewPage({
  activeCameraCount,
  totalCameraCount,
  totalTracks,
  hasValidInference,
  liveLatencyMs,
  engineStatus,
  engineLabel,
  apiHealth,
  cameras,
  webcamStatus,
  recentEvents,
  onInspectCamera,
  onOpenLiveCameras,
  onOpenSettings,
  onOpenEdgeEngine,
  onOpenActivityLog,
}: OverviewPageProps) {
  return (
    <div className="space-y-8">
      <ProductStory
        onOpenLiveCameras={onOpenLiveCameras}
        onOpenSettings={onOpenSettings}
        onOpenEdgeEngine={onOpenEdgeEngine}
      />

      {/* Live Workspace Health Strip */}
      <section
        aria-label="Live workspace health"
        className="sf-panel sf-kpi-strip overflow-hidden"
      >
        <MetricCard
          label="Live camera streams"
          value={
            activeCameraCount > 0 ? `${activeCameraCount} of ${totalCameraCount}` : 'Standby'
          }
          caption={
            activeCameraCount > 0 ? 'Hardware camera active' : 'Awaiting camera permission'
          }
          valueTone={activeCameraCount > 0 ? 'green' : 'default'}
        />

        <MetricCard
          label="Visible tracks"
          value={hasValidInference ? totalTracks : 'Not streaming'}
          caption={hasValidInference ? 'Current frame only' : 'Run live or demo feed'}
          valueTone={hasValidInference ? 'green' : 'default'}
        />

        <MetricCard
          label="Inference duration"
          value={hasValidInference && liveLatencyMs > 0 ? `${liveLatencyMs} ms` : 'Not measured'}
          caption={engineLabel}
          valueTone={hasValidInference && liveLatencyMs > 0 ? 'warning' : 'default'}
        />

        <MetricCard
          label="Engine state"
          value={
            engineStatus === 'READY'
              ? 'Model ready'
              : engineStatus === 'INITIALIZING'
              ? 'Loading'
              : engineStatus === 'CAMERA_BLOCKED'
              ? 'Camera standby'
              : 'Needs attention'
          }
          caption={
            apiHealth
              ? apiHealth.mode === 'local-edge'
                ? 'Local edge mode active'
                : `Remote API ${apiHealth.status}`
              : 'Checking API health...'
          }
          valueTone={
            engineStatus === 'READY'
              ? 'green'
              : engineStatus === 'INITIALIZING'
              ? 'warning'
              : engineStatus === 'CAMERA_BLOCKED'
              ? 'default'
              : 'danger'
          }
        />
      </section>

      {/* Operational Sources + Recent Session Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div>
              <h2 className="text-sm font-bold text-[#F4F4ED]">Configured video sources</h2>
              <p className="text-xs text-[#B4B8A5] mt-0.5">
                Jump directly into any source in Live Cameras
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenLiveCameras}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D2FF00] hover:text-[#BFEA1A] cursor-pointer"
            >
              <span>Open studio</span>
              <ArrowUpRight size={14} />
            </button>
          </div>

          <div className="divide-y divide-[rgba(244,244,237,0.1)]">
            {cameras.map((cam) => {
              const isWebcam = cam.source_type === 'hardware_webcam';
              const isDemo = cam.source_type === 'demo_image';
              const statusLabel = isWebcam
                ? webcamStatus === 'connected'
                  ? 'Connected'
                  : webcamStatus === 'denied'
                  ? 'Permission denied'
                  : 'Standby'
                : isDemo
                ? 'Static demo'
                : 'Unavailable';

              const statusTone: StatusTone = isWebcam
                ? webcamStatus === 'connected'
                  ? 'live'
                  : webcamStatus === 'denied'
                  ? 'danger'
                  : 'standby'
                : isDemo
                ? 'info'
                : 'warning';

              return (
                <div
                  key={cam.id}
                  className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#3A402E] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#F4F4ED] truncate">
                      {cam.name}
                    </div>
                    <div className="text-xs text-[#B4B8A5] mt-0.5 flex flex-wrap items-center gap-2">
                      <span>{cam.location}</span>
                      <span aria-hidden="true" className="text-[rgba(244,244,237,0.28)]">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-[#DDE1D2]">
                        {cam.resolution}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <StatusBadge label={statusLabel} tone={statusTone} />
                    <button
                      type="button"
                      onClick={() => onInspectCamera(cam.id)}
                      className="sf-button sf-button--secondary min-h-[36px] py-1.5 px-3 text-xs"
                    >
                      <span>Inspect</span>
                      <ArrowUpRight size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="lg:col-span-5 space-y-5">
          <section className="sf-panel overflow-hidden">
            <div className="sf-panel__header">
              <div className="flex items-center gap-2">
                <Activity size={15} className="text-[#D2FF00]" />
                <h2 className="text-sm font-bold text-[#F4F4ED]">Recent session activity</h2>
              </div>
              <button
                type="button"
                onClick={onOpenActivityLog}
                className="text-xs font-semibold text-[#DDE1D2] hover:text-[#D2FF00] cursor-pointer"
              >
                View all
              </button>
            </div>

            {recentEvents.length > 0 ? (
              <div className="divide-y divide-[rgba(244,244,237,0.1)] text-xs">
                {recentEvents.slice(0, 4).map((evt) => (
                  <div
                    key={evt.id}
                    className="px-5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[#D2FF00]">{evt.className}</span>
                      <span className="text-[#B4B8A5]"> · Track #{evt.trackId}</span>
                      <div className="text-[11px] text-[#DDE1D2] truncate mt-0.5">
                        {evt.cameraName}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums text-[11px] shrink-0">
                      <div className="font-semibold text-[#F4F4ED]">
                        {Math.round(evt.confidence * 100)}%
                      </div>
                      <div className="text-[#B4B8A5]">{evt.timestamp}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-5 py-7 text-center text-xs text-[#B4B8A5] leading-relaxed">
                No verified detections logged in this session yet. Launch Live Cameras to run
                real inference.
              </div>
            )}
          </section>

          <section className="sf-panel p-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.04em] text-[#B4B8A5]">
              Quick actions
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={onOpenLiveCameras}
                className="flex flex-col items-start justify-between gap-2 min-h-[76px] p-3.5 rounded-[7.2px] bg-[#282C20] hover:bg-[#3A402E] hover:border-[#D2FF00]/65 border border-[rgba(244,244,237,0.16)] transition-colors text-left cursor-pointer"
              >
                <Camera size={16} className="text-[#D2FF00]" />
                <span className="text-xs font-semibold text-[#F4F4ED]">Start camera</span>
              </button>
              <button
                type="button"
                onClick={onOpenEdgeEngine}
                className="flex flex-col items-start justify-between gap-2 min-h-[76px] p-3.5 rounded-[7.2px] bg-[#282C20] hover:bg-[#3A402E] hover:border-[#ECD06F]/65 border border-[rgba(244,244,237,0.16)] transition-colors text-left cursor-pointer"
              >
                <Cpu size={16} className="text-[#ECD06F]" />
                <span className="text-xs font-semibold text-[#F4F4ED]">Edge diagnostics</span>
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex flex-col items-start justify-between gap-2 min-h-[76px] p-3.5 rounded-[7.2px] bg-[#282C20] hover:bg-[#3A402E] hover:border-[#DF6C4F]/65 border border-[rgba(244,244,237,0.16)] transition-colors text-left cursor-pointer"
              >
                <SlidersHorizontal size={16} className="text-[#DF6C4F]" />
                <span className="text-xs font-semibold text-[#F4F4ED]">Thresholds</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Capability Boundary Matrix */}
      <section aria-label="Deployment mode comparison" className="sf-panel overflow-hidden">
        <div className="sf-panel__header">
          <div>
            <h2 className="text-sm font-bold text-[#F4F4ED]">
              Browser-local inference vs. optional Python backend
            </h2>
            <p className="text-xs text-[#B4B8A5] mt-0.5">
              Clear separation between built-in client execution and self-hosted server
              pipelines.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[rgba(244,244,237,0.12)] bg-[#2F3426] text-[#B4B8A5]">
                <th className="py-3 px-5 font-semibold">Capability</th>
                <th className="py-3 px-5 font-semibold">Browser-Local Edge (Default)</th>
                <th className="py-3 px-5 font-semibold">Optional FastAPI + AI Backend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(244,244,237,0.1)] text-[#F4F4ED]">
              <tr>
                <td className="py-3 px-5 font-semibold">Detection model</td>
                <td className="py-3 px-5 text-[#DDE1D2]">
                  TensorFlow.js COCO-SSD (lite_mobilenet_v2)
                </td>
                <td className="py-3 px-5 text-[#DDE1D2]">
                  Ultralytics YOLOv8 (yolov8n.pt / custom weights)
                </td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-semibold">Multi-object tracker</td>
                <td className="py-3 px-5 text-[#DDE1D2]">
                  Per-camera Greedy IoU Tracker (client-side)
                </td>
                <td className="py-3 px-5 text-[#DDE1D2]">
                  Ultralytics ByteTrack MOT (server-side)
                </td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-semibold">Pose keypoints</td>
                <td className="py-3 px-5 text-[#B4B8A5]">Not available (never fabricated)</td>
                <td className="py-3 px-5 text-[#DDE1D2]">
                  YOLOv8-Pose (17 anatomical keypoints)
                </td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-semibold">Video sources</td>
                <td className="py-3 px-5 text-[#DDE1D2]">
                  Local browser webcam + static demo image
                </td>
                <td className="py-3 px-5 text-[#DDE1D2]">Multi-channel RTSP / RTSPS ingestion</td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-semibold">API keys required</td>
                <td className="py-3 px-5 text-[#D2FF00] font-semibold">None</td>
                <td className="py-3 px-5 text-[#DDE1D2]">
                  Self-hosted BACKEND_URL configuration
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
