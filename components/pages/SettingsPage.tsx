'use client';

import React from 'react';
import { RefreshCw, ArrowRight, ShieldCheck, Camera, Sliders } from 'lucide-react';
import CVControlPanel from '../CVControlPanel';
import { publicConfig } from '../../config/env';
import type { BackendHealth } from '../../lib/api/health';
import type { CVEngineStatus } from '../../utils/cvEngine';

export interface SettingsPageProps {
  engineStatus: CVEngineStatus;
  engineLabel: string;
  apiHealth: BackendHealth | null;
  isCheckingApi: boolean;
  isSidebarCollapsed: boolean;
  onToggleSidebarCollapse: () => void;
  onRecheckApi: () => void;
  onOpenLiveCameras: () => void;
  onOpenEdgeEngine: () => void;
}

export default function SettingsPage({
  engineStatus,
  engineLabel,
  apiHealth,
  isCheckingApi,
  isSidebarCollapsed,
  onToggleSidebarCollapse,
  onRecheckApi,
  onOpenLiveCameras,
  onOpenEdgeEngine,
}: SettingsPageProps) {
  return (
    <div className="max-w-5xl space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#858A81] tracking-[0.04em]">
            System / Configuration
          </div>
          <h1 className="text-[30px] sm:text-[36px] font-extrabold tracking-[-0.03em] text-[#191B18] leading-[1.08]">
            System Settings
          </h1>
          <p className="text-sm text-[#555B53]">
            Configure detection thresholds, workspace preferences, and inspect public
            configured vs. observed runtime state.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenLiveCameras}
          className="sf-button sf-button--primary self-start sm:self-auto"
        >
          <span>Return to live cameras</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* Section 1: Detection & Tracking Settings */}
      <CVControlPanel
        title="Detection & tracking settings"
        subtitle="Real-time confidence filtering, NMS overlap suppression, and per-camera IoU matching synced immediately to Live Cameras"
      />

      {/* Section 2 & 3: Camera Configuration + Interface Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div className="flex items-center gap-2">
              <Camera size={15} className="text-[#705500]" />
              <h2 className="text-sm font-bold text-[#191B18]">Camera configuration</h2>
            </div>
            <span className="text-[11px] font-mono text-[#858A81]">Configured</span>
          </div>

          <dl className="divide-y divide-[#EAECE5] text-xs">
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Default facing mode</dt>
              <dd className="font-mono font-semibold text-[#191B18]">
                {publicConfig.defaultCamera}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Target capture profile</dt>
              <dd className="font-mono text-[#191B18]">1280 × 720 · 30 fps (fallback safe)</dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#555B53]">Permission trigger</dt>
              <dd className="font-medium text-[#24633C]">Explicit user click only</dd>
            </div>
          </dl>
        </section>

        <section className="sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div className="flex items-center gap-2">
              <Sliders size={15} className="text-[#2B527A]" />
              <h2 className="text-sm font-bold text-[#191B18]">Interface preferences</h2>
            </div>
            <span className="text-[11px] font-mono text-[#858A81]">Workspace</span>
          </div>

          <div className="divide-y divide-[#EAECE5] text-xs">
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-[#191B18]">Navigation sidebar layout</div>
                <div className="text-[11px] text-[#858A81] mt-0.5">
                  Toggle between 260px expanded and 76px icon rail
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleSidebarCollapse}
                className="sf-button sf-button--secondary min-h-[34px] py-1.5 px-3 text-xs"
              >
                {isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              </button>
            </div>

            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-[#191B18]">Visual theme</div>
                <div className="text-[11px] text-[#858A81] mt-0.5">
                  SIGHTFORGE uses a dedicated light-only operations palette
                </div>
              </div>
              <span className="font-mono text-[#555B53]">Light studio</span>
            </div>
          </div>
        </section>
      </div>

      {/* Section 4: Runtime Information (Configured vs Observed) */}
      <section className="sf-panel overflow-hidden">
        <div className="sf-panel__header flex-wrap">
          <div>
            <h2 className="text-sm font-bold text-[#191B18]">
              Runtime &amp; connectivity information
            </h2>
            <p className="text-xs text-[#555B53] mt-0.5">
              Configured endpoints alongside observed live browser engine state.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenEdgeEngine}
              className="sf-button sf-button--ghost min-h-[36px] py-1.5 px-3 text-xs"
            >
              Open Edge Engine
            </button>
            <button
              type="button"
              onClick={onRecheckApi}
              disabled={isCheckingApi}
              className="sf-button sf-button--secondary min-h-[36px] py-1.5 px-3 text-xs"
            >
              <RefreshCw size={13} className={isCheckingApi ? 'animate-spin' : ''} />
              <span>{isCheckingApi ? 'Checking...' : 'Re-check health'}</span>
            </button>
          </div>
        </div>

        <dl className="divide-y divide-[#EAECE5] text-xs">
          <div className="px-5 py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <dt className="sm:col-span-4 font-semibold text-[#555B53]">
              Observed CV engine
            </dt>
            <dd className="sm:col-span-6 font-mono text-[#191B18]">
              {engineLabel} ({engineStatus})
            </dd>
            <dd className="sm:col-span-2 sm:text-right text-[11px] text-[#858A81]">
              Observed
            </dd>
          </div>

          <div className="px-5 py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <dt className="sm:col-span-4 font-semibold text-[#555B53]">
              Observed health route
            </dt>
            <dd className="sm:col-span-6 font-mono text-[#191B18]">
              {publicConfig.apiUrl}/health ·{' '}
              <span
                className={
                  apiHealth?.status === 'online'
                    ? 'text-[#24633C] font-semibold'
                    : apiHealth?.status === 'degraded'
                    ? 'text-[#705500] font-semibold'
                    : 'text-[#9B2242] font-semibold'
                }
              >
                {apiHealth
                  ? `${apiHealth.status.toUpperCase()} (${apiHealth.message})`
                  : 'Checking...'}
              </span>
            </dd>
            <dd className="sm:col-span-2 sm:text-right text-[11px] text-[#858A81]">
              Observed
            </dd>
          </div>

          <div className="px-5 py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <dt className="sm:col-span-4 font-semibold text-[#555B53]">
              Configured optional backend
            </dt>
            <dd className="sm:col-span-6 font-mono text-[#191B18]">
              {publicConfig.backendUrl
                ? publicConfig.backendUrl
                : 'Not configured (browser-local edge mode active)'}
            </dd>
            <dd className="sm:col-span-2 sm:text-right text-[11px] text-[#858A81]">
              Configured
            </dd>
          </div>
        </dl>
      </section>

      {/* Section 5: Security & Permissions */}
      <section className="sf-panel p-5 flex items-start gap-3.5">
        <div className="p-2 rounded-[10px] bg-[#EAF4E9] text-[#24633C] shrink-0">
          <ShieldCheck size={17} />
        </div>
        <div className="space-y-1 text-xs">
          <h2 className="text-sm font-bold text-[#191B18]">Security &amp; local privacy</h2>
          <p className="text-[#555B53] leading-relaxed">
            No third-party API keys or cloud credentials are required for browser-local
            COCO-SSD inference. Camera video tracks remain strictly in client memory, release
            cleanly on source switch or stop, and never stream externally unless you connect
            your own self-hosted FastAPI backend.
          </p>
        </div>
      </section>
    </div>
  );
}
