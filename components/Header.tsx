'use client';

import React from 'react';
import {
  Camera,
  Activity,
  Cpu,
  Menu,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { BRAND } from '../config/brand';
import type { CVEngineStatus } from '../utils/cvEngine';

interface HeaderProps {
  activeCameraCount: number;
  totalCameraCount: number;
  totalTracks: number;
  hasValidInference: boolean;
  liveLatencyMs?: number;
  engineStatus: CVEngineStatus;
  engineLabel: string;
  onToggleMobileMenu?: () => void;
}

export default function Header({
  activeCameraCount,
  totalCameraCount,
  totalTracks,
  hasValidInference,
  liveLatencyMs = 0,
  engineStatus,
  engineLabel,
  onToggleMobileMenu,
}: HeaderProps) {
  const engineBadge = (() => {
    switch (engineStatus) {
      case 'READY':
        return {
          text: engineLabel,
          className: 'bg-[#EEF8F0] border-[#3F8F5B]/35 text-[#256D41]',
          icon: <CheckCircle2 size={13} />,
        };
      case 'INITIALIZING':
        return {
          text: 'Engine Initializing',
          className: 'bg-[#FFF9E8] border-[#E7B900]/45 text-[#8A6700]',
          icon: <Loader2 size={13} className="animate-spin" />,
        };
      case 'CAMERA_BLOCKED':
        return {
          text: 'Camera Blocked',
          className: 'bg-[#F2F3EF] border-[#C4C9C1] text-[#374151]',
          icon: <ShieldAlert size={13} />,
        };
      case 'INFERENCE_ERROR':
        return {
          text: 'Inference Error',
          className: 'bg-[#FFF0F3] border-[#D96B83]/45 text-[#9F1239]',
          icon: <AlertTriangle size={13} />,
        };
      case 'MODEL_UNAVAILABLE':
      default:
        return {
          text: 'Engine Unavailable',
          className: 'bg-[#FFF0F3] border-[#D96B83]/45 text-[#9F1239]',
          icon: <AlertTriangle size={13} />,
        };
    }
  })();

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#D9DCD5] px-4 sm:px-6 lg:px-8 py-3 select-none">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Mobile hamburger + App Brand Title */}
        <div className="flex items-center gap-3">
          {onToggleMobileMenu && (
            <button
              type="button"
              onClick={onToggleMobileMenu}
              className="md:hidden p-2 rounded-lg text-[#555B55] hover:text-[#1B1D1A] hover:bg-[#F2F3EF] transition-colors"
              aria-label="Toggle navigation menu"
            >
              <Menu size={20} />
            </button>
          )}

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#E7B900] flex items-center justify-center font-bold text-[#111310] shadow-xs">
              <Camera size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base tracking-tight text-[#1B1D1A]">
                  {BRAND.name}
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FFF9E8] text-[#8A6700] border border-[#E7B900]/40 font-semibold">
                  v{BRAND.version}
                </span>
              </div>
              <p className="hidden sm:block text-xs text-[#555B55] leading-none mt-0.5">
                {BRAND.tagline}
              </p>
            </div>
          </div>
        </div>

        {/* Center: Truthful Live KPI Indicators */}
        <div className="hidden sm:flex items-center gap-2.5 md:gap-3 text-xs">
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border ${
              activeCameraCount > 0
                ? 'bg-[#EEF8F0] border-[#3F8F5B]/30'
                : 'bg-[#F7F7F3] border-[#D9DCD5]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                activeCameraCount > 0 ? 'bg-[#3F8F5B] animate-pulse' : 'bg-[#747A73]'
              }`}
            />
            <span className="text-[#555B55] font-medium">Connected:</span>
            <span className="font-mono font-bold text-[#1B1D1A]">
              {activeCameraCount}/{totalCameraCount}
            </span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F7F7F3] border border-[#D9DCD5]">
            <Activity size={14} className="text-[#B08A00]" />
            <span className="text-[#555B55] font-medium">Tracks:</span>
            <span className="font-mono font-bold text-[#1B1D1A]">
              {hasValidInference ? totalTracks : '--'}
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F7F7F3] border border-[#D9DCD5]">
            <Cpu size={14} className="text-[#4D78A8]" />
            <span className="text-[#555B55] font-medium">Latency:</span>
            <span className="font-mono font-bold text-[#335B85]">
              {hasValidInference && liveLatencyMs > 0 ? `${liveLatencyMs} ms` : '-- ms'}
            </span>
          </div>
        </div>

        {/* Right: Real Engine Status & Operator Badge */}
        <div className="flex items-center gap-2.5">
          <div
            className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${engineBadge.className}`}
            title={`CV Engine State: ${engineStatus}`}
          >
            {engineBadge.icon}
            <span>{engineBadge.text}</span>
          </div>

          <div className="h-4 w-px bg-[#D9DCD5] hidden sm:block" />

          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#E7B900]/20 border border-[#E7B900]/40 flex items-center justify-center font-bold text-xs text-[#1B1D1A]">
              OP
            </div>
            <div className="hidden lg:block text-left text-xs leading-tight">
              <div className="font-semibold text-[#1B1D1A]">Vision Operator</div>
              <div className="text-[11px] text-[#555B55]">Station #01</div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
