'use client';

import React from 'react';
import { ArrowUpRight, Camera, Cpu, SlidersHorizontal, Activity } from 'lucide-react';
import ProductStory from '../overview/ProductStory';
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
      {/* Editorial Product Story & Hero */}
      <ProductStory
        onOpenLiveCameras={onOpenLiveCameras}
        onOpenSettings={onOpenSettings}
        onOpenEdgeEngine={onOpenEdgeEngine}
      />

      {/* Live Workspace Health Strip (100% Real Runtime Values) */}
      <section
        aria-label="Live workspace health"
        className="sf-panel grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 sm:divide-x divide-[#EAECE5] overflow-hidden"
      >
        <div className="p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Connected cameras</div>
          <div className="sf-kpi-lg text-[32px] text-[#191B18]">
            {activeCameraCount}/{totalCameraCount}
          </div>
          <div className="text-[11px] text-[#858A81]">
            {activeCameraCount > 0 ? 'Hardware stream active' : 'Awaiting user start'}
          </div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Visible tracks</div>
          <div className="sf-kpi-lg text-[32px] text-[#191B18]">
            {hasValidInference ? totalTracks : '--'}
          </div>
          <div className="text-[11px] text-[#858A81]">Current frame only</div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Inference latency</div>
          <div className="sf-kpi-lg text-[32px] text-[#2B527A]">
            {hasValidInference && liveLatencyMs > 0 ? `${liveLatencyMs} ms` : '-- ms'}
          </div>
          <div className="text-[11px] text-[#858A81] truncate">{engineLabel}</div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Engine state</div>
          <div className="font-mono text-base font-bold text-[#191B18] pt-1.5 truncate">
            {engineStatus}
          </div>
          <div className="text-[11px] text-[#858A81] truncate">
            {apiHealth
              ? apiHealth.mode === 'local-edge'
                ? 'Local edge mode active'
                : `Remote API ${apiHealth.status}`
              : 'Checking API health...'}
          </div>
        </div>
      </section>

      {/* Asymmetric Operational Overview: Video Sources + Recent Session Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Configured Camera Sources Quick Launch */}
        <section className="lg:col-span-7 sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div>
              <h2 className="text-sm font-bold text-[#191B18]">Configured video sources</h2>
              <p className="text-xs text-[#555B53] mt-0.5">
                Jump directly into any source in Live Cameras
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenLiveCameras}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#191B18] hover:text-[#705500] cursor-pointer"
            >
              <span>Open studio</span>
              <ArrowUpRight size={14} />
            </button>
          </div>

          <div className="divide-y divide-[#EAECE5]">
            {cameras.map((cam) => {
              const isWebcam = cam.source_type === 'hardware_webcam';
              const isDemo = cam.source_type === 'demo_image';
              const statusText = isWebcam
                ? webcamStatus === 'connected'
                  ? 'Connected'
                  : webcamStatus === 'denied'
                  ? 'Permission required'
                  : 'Standby'
                : isDemo
                ? 'Static demo'
                : 'Backend pending';

              const statusColor = isWebcam
                ? webcamStatus === 'connected'
                  ? 'text-[#24633C]'
                  : webcamStatus === 'denied'
                  ? 'text-[#9B2242]'
                  : 'text-[#555B53]'
                : isDemo
                ? 'text-[#2B527A]'
                : 'text-[#705500]';

              return (
                <div
                  key={cam.id}
                  className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F5F5F0]/60 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#191B18] truncate">
                      {cam.name}
                    </div>
                    <div className="text-xs text-[#555B53] mt-0.5 flex flex-wrap items-center gap-2">
                      <span>{cam.location}</span>
                      <span aria-hidden="true" className="text-[#C8CCC1]">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">{cam.resolution}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span className={`text-xs font-semibold ${statusColor}`}>
                      {statusText}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectCamera(cam.id)}
                      className="sf-button sf-button--secondary min-h-[34px] py-1.5 px-3 text-xs"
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

        {/* Right: Recent Session Activity & Quick Actions */}
        <div className="lg:col-span-5 space-y-5">
          <section className="sf-panel overflow-hidden">
            <div className="sf-panel__header">
              <div className="flex items-center gap-2">
                <Activity size={15} className="text-[#42845A]" />
                <h2 className="text-sm font-bold text-[#191B18]">Recent session activity</h2>
              </div>
              <button
                type="button"
                onClick={onOpenActivityLog}
                className="text-xs font-semibold text-[#555B53] hover:text-[#191B18] cursor-pointer"
              >
                View all
              </button>
            </div>

            {recentEvents.length > 0 ? (
              <div className="divide-y divide-[#EAECE5] text-xs">
                {recentEvents.slice(0, 4).map((evt) => (
                  <div
                    key={evt.id}
                    className="px-5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[#24633C]">{evt.className}</span>
                      <span className="text-[#858A81]"> · Track #{evt.trackId}</span>
                      <div className="text-[11px] text-[#555B53] truncate mt-0.5">
                        {evt.cameraName}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums text-[11px] shrink-0">
                      <div className="font-semibold text-[#191B18]">
                        {Math.round(evt.confidence * 100)}%
                      </div>
                      <div className="text-[#858A81]">{evt.timestamp}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-5 py-7 text-center text-xs text-[#858A81] leading-relaxed">
                No verified detections logged in this session yet. Launch Live Cameras to run
                real inference.
              </div>
            )}
          </section>

          {/* Compact Quick Actions */}
          <section className="sf-panel p-5 space-y-3">
            <h2 className="text-xs font-semibold text-[#858A81]">Quick actions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={onOpenLiveCameras}
                className="flex flex-col items-start gap-2 p-3 rounded-[10px] bg-[#F5F5F0] hover:bg-[#FFF4C7]/55 border border-[#DFE1D9] transition-colors text-left cursor-pointer"
              >
                <Camera size={16} className="text-[#705500]" />
                <span className="text-xs font-semibold text-[#191B18]">Start camera</span>
              </button>
              <button
                type="button"
                onClick={onOpenEdgeEngine}
                className="flex flex-col items-start gap-2 p-3 rounded-[10px] bg-[#F5F5F0] hover:bg-[#F0F1EB] border border-[#DFE1D9] transition-colors text-left cursor-pointer"
              >
                <Cpu size={16} className="text-[#2B527A]" />
                <span className="text-xs font-semibold text-[#191B18]">Edge diagnostics</span>
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex flex-col items-start gap-2 p-3 rounded-[10px] bg-[#F5F5F0] hover:bg-[#F0F1EB] border border-[#DFE1D9] transition-colors text-left cursor-pointer"
              >
                <SlidersHorizontal size={16} className="text-[#24633C]" />
                <span className="text-xs font-semibold text-[#191B18]">Thresholds</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Capability Boundary Matrix: Browser Edge vs Optional Python Backend */}
      <section aria-label="Deployment mode comparison" className="sf-panel overflow-hidden">
        <div className="sf-panel__header">
          <div>
            <h2 className="text-sm font-bold text-[#191B18]">
              Browser-local inference vs. optional Python backend
            </h2>
            <p className="text-xs text-[#555B53] mt-0.5">
              Clear separation between built-in client execution and self-hosted server
              pipelines.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#EAECE5] bg-[#F5F5F0] text-[#555B53]">
                <th className="py-3 px-5 font-semibold">Capability</th>
                <th className="py-3 px-5 font-semibold">Browser-Local Edge (Default)</th>
                <th className="py-3 px-5 font-semibold">Optional FastAPI + AI Backend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAECE5] text-[#191B18]">
              <tr>
                <td className="py-3 px-5 font-semibold">Detection model</td>
                <td className="py-3 px-5">TensorFlow.js COCO-SSD (lite_mobilenet_v2)</td>
                <td className="py-3 px-5">Ultralytics YOLOv8 (yolov8n.pt / custom weights)</td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-semibold">Multi-object tracker</td>
                <td className="py-3 px-5">Per-camera Greedy IoU Tracker (client-side)</td>
                <td className="py-3 px-5">Ultralytics ByteTrack MOT (server-side)</td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-semibold">Pose keypoints</td>
                <td className="py-3 px-5 text-[#858A81]">Not available (never fabricated)</td>
                <td className="py-3 px-5">YOLOv8-Pose (17 anatomical keypoints)</td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-semibold">Video sources</td>
                <td className="py-3 px-5">Local browser webcam + static demo image</td>
                <td className="py-3 px-5">Multi-channel RTSP / RTSPS ingestion</td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-semibold">API keys required</td>
                <td className="py-3 px-5 text-[#24633C] font-semibold">None</td>
                <td className="py-3 px-5">Self-hosted BACKEND_URL configuration</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
