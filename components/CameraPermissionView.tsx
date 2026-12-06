'use client';

import React, { useState } from 'react';
import {
  HelpCircle,
  RefreshCw,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
  VideoOff,
  Camera,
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

function OpticalLensIllustration({
  tone,
}: {
  tone: 'standby' | 'requesting' | 'error';
}) {
  const accent =
    tone === 'error' ? '#CE7186' : tone === 'requesting' ? '#E8B900' : '#E8B900';

  return (
    <svg
      width="68"
      height="68"
      viewBox="0 0 68 68"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Outer framing ticks */}
      <path
        d="M12 20V14C12 12.8954 12.8954 12 14 12H20M48 12H54C55.1046 12 56 12.8954 56 14V20M56 48V54C56 55.1046 55.1046 56 54 56H48M20 56H14C12.8954 56 12 55.1046 12 54V48"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {/* Concentric optical housing */}
      <circle
        cx="34"
        cy="34"
        r="19"
        fill="rgba(255,255,255,0.03)"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1.5"
      />
      <circle
        cx="34"
        cy="34"
        r="12"
        fill="rgba(23,26,23,0.9)"
        stroke={accent}
        strokeOpacity="0.65"
        strokeWidth="1.5"
      />
      {/* Inner aperture core */}
      <circle cx="34" cy="34" r="4.5" fill={accent} fillOpacity="0.92" />
      <circle cx="39" cy="29" r="1.5" fill="rgba(255,255,255,0.65)" />
    </svg>
  );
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

  const isErrorState =
    status === 'denied' || status === 'unavailable' || status === 'error';

  const statusMeta =
    status === 'requesting'
      ? {
          kicker: 'Requesting camera access',
          heading: 'Waiting for browser permission',
          tone: 'requesting' as const,
          kickerClass: 'text-[#F5CC2E]',
        }
      : status === 'denied'
      ? {
          kicker: 'Permission denied',
          heading: 'Camera access was blocked',
          tone: 'error' as const,
          kickerClass: 'text-[#F2A7B7]',
        }
      : status === 'unavailable'
      ? {
          kicker: 'No camera detected',
          heading: 'Hardware camera unavailable',
          tone: 'error' as const,
          kickerClass: 'text-[#F2A7B7]',
        }
      : status === 'error'
      ? {
          kicker: 'Stream error',
          heading: 'Unable to initialize camera',
          tone: 'error' as const,
          kickerClass: 'text-[#F2A7B7]',
        }
      : {
          kicker: 'Camera access required',
          heading: 'Enable camera to start live inference',
          tone: 'standby' as const,
          kickerClass: 'text-[#E8B900]',
        };

  return (
    <section className="relative w-full h-full bg-[#171A17] overflow-hidden">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="block w-full h-full object-contain bg-[#171A17]"
      />

      {status !== 'connected' && (
        <div className="absolute inset-0 z-20 camera-standby-grid flex items-center justify-center p-5 sm:p-8 pt-14 pb-14 overflow-y-auto">
          {/* Subtle Architectural Corner Reticle Guides */}
          <span
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute top-14 left-5 w-4 h-4 border-t border-l border-white/18"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute top-14 right-5 w-4 h-4 border-t border-r border-white/18"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute bottom-12 left-5 w-4 h-4 border-b border-l border-white/18"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute bottom-12 right-5 w-4 h-4 border-b border-r border-white/18"
          />

          {/* Centered Optical Composition (No Heavy Box-in-a-Box) */}
          <div className="w-full max-w-[460px] flex flex-col items-center text-center space-y-4">
            <OpticalLensIllustration tone={statusMeta.tone} />

            <div className="space-y-1.5">
              <div
                className={`text-[11px] font-semibold tracking-[0.06em] ${statusMeta.kickerClass}`}
              >
                {statusMeta.kicker}
              </div>
              <h2 className="text-lg sm:text-[21px] font-bold text-white tracking-[-0.015em] leading-snug">
                {statusMeta.heading}
              </h2>
            </div>

            {error ? (
              <p
                role="alert"
                className="w-full text-xs sm:text-[13px] text-[#FFE4E9] bg-[#9B2242]/28 border border-[#CE7186]/40 rounded-[12px] px-4 py-3 leading-relaxed text-left"
              >
                {error}
              </p>
            ) : (
              <p className="text-xs sm:text-[13px] text-white/75 leading-relaxed max-w-[390px]">
                Browser permission is requested only when you click below. Frames stay
                entirely local inside your browser for COCO-SSD inference.
              </p>
            )}

            {/* Primary & Secondary Actions */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onStartCamera}
                disabled={status === 'requesting'}
                className="sf-button sf-button--primary min-h-[42px] px-5 text-[13px]"
              >
                {status === 'requesting' ? (
                  <RefreshCw size={15} className="animate-spin" />
                ) : isErrorState ? (
                  <RefreshCw size={15} />
                ) : (
                  <Camera size={15} />
                )}
                <span>
                  {status === 'requesting'
                    ? 'Requesting access...'
                    : status === 'idle'
                    ? 'Enable camera'
                    : 'Retry camera'}
                </span>
              </button>

              {onSwitchToDemo && (
                <button
                  type="button"
                  onClick={onSwitchToDemo}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-[10px] bg-white/8 hover:bg-white/14 text-white/92 font-medium text-xs border border-white/16 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ImageIcon size={14} className="text-white/75" />
                  <span>Inspect static demo</span>
                </button>
              )}
            </div>

            {/* Quiet Setup Guide Toggle */}
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => setShowGuide((prev) => !prev)}
                aria-expanded={showGuide}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-white/65 hover:text-white transition-colors cursor-pointer py-1 px-2 rounded-[8px]"
              >
                <HelpCircle size={13} />
                <span>Camera setup guide</span>
                {showGuide ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
            </div>

            {showGuide && (
              <div className="w-full rounded-[12px] bg-[#222621]/95 border border-white/14 p-4 text-left text-[11px] sm:text-xs text-white/85 space-y-2">
                <div className="font-semibold text-[#F5CC2E]">
                  Enabling local browser camera access
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-white/80 leading-relaxed">
                  <li>
                    Open the site-settings or lock icon in your browser address bar and set{' '}
                    <span className="font-semibold text-white">Camera</span> to{' '}
                    <span className="font-semibold text-white">Allow</span>.
                  </li>
                  <li>
                    Verify no other meeting or capture application is locking your webcam,
                    then click{' '}
                    <span className="font-semibold text-white">Enable camera</span>.
                  </li>
                  {isEmbeddedIframe && (
                    <li>
                      You are viewing inside an embedded preview frame. If camera delegation
                      remains restricted, open the standalone HTTPS URL in a dedicated browser
                      tab.
                    </li>
                  )}
                </ol>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Connected Hardware Camera Compact Control Bar (Bottom-Right to Stay Clear of Telemetry) */}
      {status === 'connected' && (
        <div className="absolute bottom-3 right-3 z-30 flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-[12px] bg-[#171A17]/88 backdrop-blur-sm border border-white/16 text-white text-xs">
          <span className="flex items-center gap-1.5 font-medium text-white/92 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[#42845A]" />
            <span>Camera active</span>
          </span>

          {devices.length > 1 && onSwitchDevice && (
            <select
              aria-label="Select camera device"
              value={activeDeviceId}
              onChange={(e) => onSwitchDevice(e.target.value)}
              className="px-2 py-1 rounded-[7px] border border-white/18 bg-[#222621] text-[11px] font-medium text-white max-w-[160px]"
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
            className="inline-flex items-center gap-1.5 min-h-[28px] px-2.5 py-1 rounded-[7px] bg-white/12 hover:bg-white/20 text-white font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap"
          >
            <VideoOff size={12} />
            <span>Stop</span>
          </button>
        </div>
      )}
    </section>
  );
}
