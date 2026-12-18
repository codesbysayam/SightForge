'use client';

import React from 'react';
import { RefreshCw, ArrowRight, ShieldCheck, Camera, Sliders } from 'lucide-react';
import CVControlPanel from '../CVControlPanel';
import { PageHeader, Button } from '../ui';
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
      <PageHeader
        kicker="System / Configuration"
        title="System Settings"
        description="Configure detection thresholds, workspace preferences, and inspect configured defaults alongside observed runtime state."
        actions={
          <Button variant="primary" onClick={onOpenLiveCameras}>
            <span>Return to live cameras</span>
            <ArrowRight size={14} />
          </Button>
        }
      />

      <CVControlPanel
        title="Detection and tracking settings"
        subtitle="Real-time confidence filtering, NMS overlap suppression, and per-camera IoU matching synced immediately to Live Cameras"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div className="flex items-center gap-2">
              <Camera size={15} className="text-[#A66E12]" />
              <h2 className="text-sm font-bold text-[#1D241E]">Camera configuration</h2>
            </div>
            <span className="text-[11px] font-mono text-[#788178]">Configured</span>
          </div>

          <dl className="divide-y divide-[#EAECE6] text-xs">
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#586258]">Default facing mode</dt>
              <dd className="font-mono font-semibold text-[#1D241E]">
                {publicConfig.defaultCamera}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#586258]">Target capture profile</dt>
              <dd className="font-mono text-[#1D241E]">1280 × 720 · 30 fps (fallback safe)</dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <dt className="text-[#586258]">Permission trigger</dt>
              <dd className="font-medium text-[#245736]">Explicit user click only</dd>
            </div>
          </dl>
        </section>

        <section className="sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div className="flex items-center gap-2">
              <Sliders size={15} className="text-[#2A4E73]" />
              <h2 className="text-sm font-bold text-[#1D241E]">Interface preferences</h2>
            </div>
            <span className="text-[11px] font-mono text-[#788178]">Workspace</span>
          </div>

          <div className="divide-y divide-[#EAECE6] text-xs">
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-[#1D241E]">Navigation sidebar layout</div>
                <div className="text-[11px] text-[#788178] mt-0.5">
                  Toggle between 256px expanded and 76px icon rail
                </div>
              </div>
              <Button variant="secondary" size="sm" onClick={onToggleSidebarCollapse}>
                {isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              </Button>
            </div>

            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-[#1D241E]">Visual theme</div>
                <div className="text-[11px] text-[#788178] mt-0.5">
                  Dedicated light operations surface palette
                </div>
              </div>
              <span className="font-mono text-[#586258]">Light studio</span>
            </div>
          </div>
        </section>
      </div>

      <section className="sf-panel overflow-hidden">
        <div className="sf-panel__header flex-wrap">
          <div>
            <h2 className="text-sm font-bold text-[#1D241E]">
              Runtime and connectivity information
            </h2>
            <p className="text-xs text-[#586258] mt-0.5">
              Configured defaults alongside observed live browser engine state.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onOpenEdgeEngine}>
              Open Edge Engine
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={onRecheckApi}
              disabled={isCheckingApi}
            >
              <RefreshCw size={13} className={isCheckingApi ? 'animate-spin' : ''} />
              <span>{isCheckingApi ? 'Checking...' : 'Re-check health'}</span>
            </Button>
          </div>
        </div>

        <dl className="divide-y divide-[#EAECE6] text-xs">
          <div className="px-5 py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <dt className="sm:col-span-4 font-semibold text-[#586258]">
              Observed CV engine
            </dt>
            <dd className="sm:col-span-6 font-mono text-[#1D241E]">
              {engineLabel} ({engineStatus})
            </dd>
            <dd className="sm:col-span-2 sm:text-right text-[11px] text-[#788178]">
              Observed
            </dd>
          </div>

          <div className="px-5 py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <dt className="sm:col-span-4 font-semibold text-[#586258]">
              Observed health route
            </dt>
            <dd className="sm:col-span-6 font-mono text-[#1D241E]">
              {publicConfig.apiUrl}/health ·{' '}
              <span
                className={
                  apiHealth?.status === 'online'
                    ? 'text-[#245736] font-semibold'
                    : apiHealth?.status === 'degraded'
                    ? 'text-[#A66E12] font-semibold'
                    : 'text-[#B94747] font-semibold'
                }
              >
                {apiHealth
                  ? `${apiHealth.status.toUpperCase()} (${apiHealth.message})`
                  : 'Checking...'}
              </span>
            </dd>
            <dd className="sm:col-span-2 sm:text-right text-[11px] text-[#788178]">
              Observed
            </dd>
          </div>

          <div className="px-5 py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <dt className="sm:col-span-4 font-semibold text-[#586258]">
              Configured optional backend
            </dt>
            <dd className="sm:col-span-6 font-mono text-[#1D241E]">
              {publicConfig.backendUrl
                ? publicConfig.backendUrl
                : 'Not configured (browser-local edge mode active)'}
            </dd>
            <dd className="sm:col-span-2 sm:text-right text-[11px] text-[#788178]">
              Configured
            </dd>
          </div>
        </dl>
      </section>

      <section className="sf-panel p-5 flex items-start gap-3.5">
        <div className="p-2 rounded-[10px] bg-[#EDF6EF] text-[#245736] shrink-0">
          <ShieldCheck size={17} />
        </div>
        <div className="space-y-1 text-xs">
          <h2 className="text-sm font-bold text-[#1D241E]">Security and local privacy</h2>
          <p className="text-[#586258] leading-relaxed">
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
