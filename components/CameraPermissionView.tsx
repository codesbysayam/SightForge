'use client';

import React, { useState } from 'react';
import {
  HelpCircle,
  RefreshCw,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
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
    tone === 'error' ? '#F43F5E' : tone === 'requesting' ? '#F59E0B' : '#38BDF8';

  return (
    <svg
      width="60"
      height="60"
      viewBox="0 0 68 68"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M12 20V14C12 12.8954 12.8954 12 14 12H20M48 12H54C55.1046 12 56 12.8954 56 14V20M56 48V54C56 55.1046 55.1046 56 54 56H48M20 56H14C12.8954 56 12 55.1046 12 54V48"
        stroke="rgba(226,232,240,0.34)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle
        cx="34"
        cy="34"
        r="19"
        fill="rgba(226,232,240,0.04)"
        stroke="rgba(226,232,240,0.18)"
        strokeWidth="1.5"
      />
      <circle
        cx="34"
        cy="34"
        r="12"
        fill="#090D14"
        stroke={accent}
        strokeOpacity="0.85"
        strokeWidth="1.5"
      />
      <circle cx="34" cy="34" r="4.5" fill={accent} fillOpacity="0.95" />
      <circle cx="39" cy="29" r="1.5" fill="rgba(248,250,252,0.75)" />
    </svg>
  );
}

export default function CameraPermissionView({
  videoRef,
  status,
  error,
  isEmbeddedIframe,
  onStartCamera,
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
          kickerClass: 'text-[#F59E0B]',
        }
      : status === 'denied'
      ? {
          kicker: 'Permission blocked',
          heading: 'Camera access was denied',
          tone: 'error' as const,
          kickerClass: 'text-[#FDA4AF]',
        }
      : status === 'unavailable'
      ? {
          kicker: 'No camera detected',
          heading: 'Hardware camera unavailable',
          tone: 'error' as const,
          kickerClass: 'text-[#FDA4AF]',
        }
      : status === 'error'
      ? {
          kicker: 'Stream error',
          heading: 'Unable to initialize camera',
          tone: 'error' as const,
          kickerClass: 'text-[#FDA4AF]',
        }
      : {
          kicker: 'Camera access required',
          heading: 'Allow local camera access for live inference',
          tone: 'standby' as const,
          kickerClass: 'text-[#38BDF8]',
        };

  return (
    <section className="relative w-full h-full bg-[#090D14] overflow-hidden">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="sf-media-crisp block w-full h-full object-contain bg-[#090D14]"
      />

      {status !== 'connected' && (
        <div className="absolute inset-0 z-20 sf-camera-empty flex items-center justify-center p-5 sm:p-8 overflow-y-auto">
          <div className="w-full max-w-[460px] flex flex-col items-center text-center space-y-4">
            <OpticalLensIllustration tone={statusMeta.tone} />

            <div className="space-y-1.5">
              <div
                className={`text-[11px] font-mono font-semibold tracking-[0.06em] uppercase ${statusMeta.kickerClass}`}
              >
                {statusMeta.kicker}
              </div>
              <h2 className="text-lg sm:text-[20px] font-bold text-[#F8FAFC] tracking-[-0.025em] leading-snug">
                {statusMeta.heading}
              </h2>
            </div>

            {error ? (
              <p
                role="alert"
                className="w-full text-xs text-[#F8FAFC] bg-[#F43F5E]/16 border border-[#F43F5E]/40 rounded-[8px] px-4 py-3 leading-relaxed text-left"
              >
                {error}
              </p>
            ) : (
              <p className="text-xs sm:text-[13px] text-[#CBD5E1] leading-relaxed max-w-[400px]">
                Browser permission is requested only when you click Allow camera access. Video
                frames stay local in your browser for COCO-SSD detection.
              </p>
            )}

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
                    ? 'Allow camera access'
                    : 'Retry camera access'}
                </span>
              </button>

              {onSwitchToDemo && (
                <button
                  type="button"
                  onClick={onSwitchToDemo}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-[8px] bg-[#171E2C] hover:bg-[#1E2738] text-[#F8FAFC] font-semibold text-xs border border-[rgba(226,232,240,0.18)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ImageIcon size={14} className="text-[#F59E0B]" />
                  <span>Use demo image</span>
                </button>
              )}
            </div>

            <div className="flex flex-col items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => setShowGuide((prev) => !prev)}
                aria-expanded={showGuide}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors cursor-pointer py-1 px-2 rounded-[8px]"
              >
                <HelpCircle size={13} />
                <span>Camera setup help</span>
                {showGuide ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>

              <p className="text-[11px] text-[#94A3B8]">
                Static demo uses a sample image and never accesses your webcam.
              </p>
            </div>

            {showGuide && (
              <div className="w-full rounded-[12px] bg-[#171E2C]/95 border border-[rgba(226,232,240,0.16)] p-4 text-left text-[11px] sm:text-xs text-[#CBD5E1] space-y-2">
                <div className="font-semibold text-[#F59E0B]">
                  Enabling local browser camera access
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-[#CBD5E1] leading-relaxed">
                  <li>
                    Open the site settings or lock icon in your browser address bar and set{' '}
                    <span className="font-semibold text-[#F8FAFC]">Camera</span> to{' '}
                    <span className="font-semibold text-[#F8FAFC]">Allow</span>.
                  </li>
                  <li>
                    Ensure no other video call or capture app is holding the webcam, then click{' '}
                    <span className="font-semibold text-[#F8FAFC]">Allow camera access</span>.
                  </li>
                  {isEmbeddedIframe && (
                    <li>
                      You are viewing inside an embedded preview frame. If camera permissions
                      are restricted by the host frame, open the standalone HTTPS link in a new
                      browser tab.
                    </li>
                  )}
                </ol>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
