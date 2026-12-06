'use client';

import React, { useState } from 'react';
import {
  Camera,
  CameraOff,
  HelpCircle,
  RefreshCw,
  Image as ImageIcon,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { CameraDeviceOption, CameraStatus } from '../hooks/useCamera';

interface CameraPermissionViewProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  error: string | null;
  isEmbeddedIframe: boolean;
  devices?: CameraDeviceOption[];
  activeDeviceId?: string;
  onStartCamera: () => void;
  onStopCamera: () => void;
  onSwitchDevice?: (deviceId: string) => void;
  onSwitchToDemo?: () => void;
}

export default function CameraPermissionView({
  videoRef,
  status,
  error,
  isEmbeddedIframe,
  devices = [],
  activeDeviceId = '',
  onStartCamera,
  onStopCamera,
  onSwitchDevice,
  onSwitchToDemo,
}: CameraPermissionViewProps) {
  const [showGuide, setShowGuide] = useState(false);

  const statusBadge =
    status === 'requesting'
      ? {
          label: 'Requesting permission',
          className: 'bg-[#FFF9E8] text-[#7A5B00] border-[#E7B900]/50',
        }
      : status === 'denied'
      ? {
          label: 'Permission denied',
          className: 'bg-[#FFF0F3] text-[#9F1239] border-[#FDA4AF]',
        }
      : status === 'unavailable'
      ? {
          label: 'Camera unavailable',
          className: 'bg-[#FFF0F3] text-[#9F1239] border-[#FDA4AF]',
        }
      : status === 'error'
      ? {
          label: 'Connection error',
          className: 'bg-[#FFF0F3] text-[#9F1239] border-[#FDA4AF]',
        }
      : {
          label: 'Not connected',
          className: 'bg-[#F2F3EF] text-[#374151] border-[#D9DCD5]',
        };

  const headingText =
    status === 'requesting'
      ? 'Connecting to camera...'
      : status === 'denied'
      ? 'Camera access required'
      : status === 'unavailable'
      ? 'Camera unavailable'
      : status === 'error'
      ? 'Camera connection error'
      : 'Camera access required';

  return (
    <section className="relative w-full h-full bg-[#181818] overflow-hidden">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="block w-full h-full object-contain bg-[#181818]"
      />

      {status !== 'connected' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4 sm:p-6 pt-14 pb-12 bg-[#141614]/95 overflow-y-auto">
          <div className="w-full max-w-[480px] rounded-xl bg-[#222522] border border-white/15 shadow-lg p-5 sm:p-6 text-center space-y-3.5">
            <div className="flex flex-col items-center gap-2.5">
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center border ${
                  status === 'denied' || status === 'unavailable' || status === 'error'
                    ? 'bg-[#D96B83]/20 border-[#FDA4AF]/50 text-[#FDA4AF]'
                    : 'bg-[#E7B900]/20 border-[#E7B900]/50 text-[#F5CC2E]'
                }`}
              >
                {status === 'denied' ? (
                  <ShieldAlert size={20} />
                ) : status === 'unavailable' ? (
                  <CameraOff size={20} />
                ) : (
                  <Camera size={20} />
                )}
              </div>

              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-semibold tracking-wide ${statusBadge.className}`}
              >
                {statusBadge.label}
              </span>

              <h2 className="text-base font-bold text-white tracking-tight">
                {headingText}
              </h2>
            </div>

            {error ? (
              <p
                role="alert"
                className="text-xs sm:text-[13px] text-[#FFE4E6] bg-[#9F1239]/30 border border-[#FDA4AF]/35 rounded-lg px-3.5 py-2.5 leading-relaxed text-left"
              >
                {error}
              </p>
            ) : (
              <p className="text-xs sm:text-[13px] text-white/90 leading-relaxed">
                SIGHTFORGE requests camera permission only when you click below. Enable
                camera access in your browser to run live video inference.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onStartCamera}
                disabled={status === 'requesting'}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-[#E7B900] hover:bg-[#D4A800] disabled:opacity-60 disabled:cursor-wait text-[#111310] font-semibold text-xs transition-colors cursor-pointer"
              >
                <RefreshCw size={14} className={status === 'requesting' ? 'animate-spin' : ''} />
                <span>
                  {status === 'requesting'
                    ? 'Requesting...'
                    : status === 'idle'
                    ? 'Allow Camera'
                    : 'Retry Camera'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowGuide((prev) => !prev)}
                aria-expanded={showGuide}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium text-xs border border-white/20 transition-colors cursor-pointer"
              >
                <HelpCircle size={14} />
                <span>Camera Settings Guide</span>
                {showGuide ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>

              {onSwitchToDemo && (
                <button
                  type="button"
                  onClick={onSwitchToDemo}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/15 text-white/95 font-medium text-xs border border-white/15 transition-colors cursor-pointer"
                >
                  <ImageIcon size={14} />
                  <span>Use Demo Image</span>
                </button>
              )}
            </div>

            {showGuide && (
              <div className="mt-2 rounded-lg bg-[#141614] border border-white/15 p-3.5 text-left text-[11px] sm:text-xs text-white/90 space-y-1.5">
                <div className="font-semibold text-[#F5CC2E]">
                  How to enable camera access:
                </div>
                <ol className="list-decimal list-inside space-y-1 text-white/85 leading-relaxed">
                  <li>
                    Click the lock / site-settings icon in your browser address bar and set{' '}
                    <span className="font-semibold text-white">Camera</span> to{' '}
                    <span className="font-semibold text-white">Allow</span>.
                  </li>
                  <li>
                    Ensure no other app (Zoom, Teams, OBS) is locking your webcam, then click{' '}
                    <span className="font-semibold text-white">Retry Camera</span>.
                  </li>
                  {isEmbeddedIframe && (
                    <li>
                      You are viewing inside an embedded preview iframe. If the host preview
                      still blocks camera delegation after reloading, open the standalone HTTPS
                      deployment URL in a new browser tab.
                    </li>
                  )}
                </ol>
              </div>
            )}
          </div>
        </div>
      )}

      {status === 'connected' && (
        <div className="absolute bottom-12 left-3 z-30 flex flex-wrap items-center gap-2.5 px-3 py-2 rounded-lg bg-white text-[#1B1D1A] shadow-md border border-[#D9DCD5] text-xs">
          <span className="flex items-center gap-1.5 font-semibold">
            <span className="w-2 h-2 rounded-full bg-[#3F8F5B]" />
            Camera connected
          </span>

          {devices.length > 1 && onSwitchDevice && (
            <select
              aria-label="Select camera device"
              value={activeDeviceId}
              onChange={(e) => onSwitchDevice(e.target.value)}
              className="px-2 py-1 rounded border border-[#D9DCD5] bg-[#F7F7F3] text-[11px] font-medium text-[#1B1D1A] max-w-[160px]"
            >
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onStopCamera}
            className="min-h-[30px] px-3 py-1 rounded-md bg-[#E7B900] hover:bg-[#D4A800] text-[#111310] font-semibold text-xs transition-colors cursor-pointer"
          >
            Stop Camera
          </button>
        </div>
      )}
    </section>
  );
}
