'use client';

import React, { useState, useEffect } from 'react';
import { Bug, X } from 'lucide-react';
import { CVFrame } from '../hooks/useCVFrame';

export interface CVDebugPanelProps {
  cvFrame: CVFrame;
  sourceDimensions: { width: number; height: number };
  renderedDimensions: { width: number; height: number };
  confidenceThreshold: number;
  iouThreshold: number;
  cameraName?: string;
  onClose?: () => void;
}

export default function CVDebugPanel({
  cvFrame,
  sourceDimensions,
  renderedDimensions,
  confidenceThreshold,
  iouThreshold,
  cameraName = 'Local Camera',
  onClose,
}: CVDebugPanelProps) {
  const [frameAgeMs, setFrameAgeMs] = useState<number>(0);

  useEffect(() => {
    const timer = setInterval(() => {
      if (cvFrame.timestamp) {
        setFrameAgeMs(Math.max(0, Date.now() - cvFrame.timestamp));
      } else {
        setFrameAgeMs(0);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [cvFrame.timestamp]);

  const scaleX =
    sourceDimensions.width > 0
      ? (renderedDimensions.width / sourceDimensions.width).toFixed(3)
      : '1.000';
  const scaleY =
    sourceDimensions.height > 0
      ? (renderedDimensions.height / sourceDimensions.height).toFixed(3)
      : '1.000';

  const isStale = cvFrame.frame_id > 0 && frameAgeMs > 2500;
  const isHealthy = cvFrame.frame_id > 0 && !isStale;
  const isBrowserCocoSsd = cvFrame.model.toLowerCase().includes('coco-ssd');
  const trackerLabel = isBrowserCocoSsd ? 'Greedy IoU' : 'ByteTrack';

  return (
    <section
      aria-label="CV frame diagnostic telemetry"
      className="sf-panel border-[#3B82F6]/45 overflow-hidden text-xs font-sans"
    >
      <div className="sf-panel__header">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-[8px] bg-[#F59E0B]/15 border border-[#F59E0B]/35 text-[#F59E0B] shrink-0">
            <Bug size={15} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#F8FAFC]">
                Frame diagnostic telemetry
              </span>
              <span
                className={`text-[11px] font-mono font-semibold ${
                  isHealthy
                    ? 'text-[#38BDF8]'
                    : isStale
                    ? 'text-[#FDA4AF]'
                    : 'text-[#94A3B8]'
                }`}
              >
                · {isHealthy ? 'Active' : isStale ? 'Stale' : 'Idle'}
              </span>
            </div>
            <div className="text-[11px] text-[#CBD5E1] truncate">
              {cameraName} · Stream <span className="font-mono">{cvFrame.stream_id}</span> · Frame{' '}
              <span className="font-mono">
                {cvFrame.frame_id > 0 ? `#${cvFrame.frame_id}` : 'Awaiting'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline text-[11px] font-mono text-[#94A3B8]">
            {cvFrame.model} · {cvFrame.device.toUpperCase()}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-[8px] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1E2738] transition-colors cursor-pointer"
              aria-label="Close diagnostic panel"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      <div className="p-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-[11px] pb-4 border-b border-[rgba(226,232,240,0.08)]">
          <div>
            <div className="text-[#94A3B8]">Frame ID</div>
            <div className="font-mono tabular-nums font-bold text-sm text-[#F8FAFC] mt-0.5">
              {cvFrame.frame_id > 0 ? `#${cvFrame.frame_id}` : 'Idle'}
            </div>
          </div>
          <div>
            <div className="text-[#94A3B8]">Source</div>
            <div className="font-mono tabular-nums font-semibold text-[#F8FAFC] mt-1">
              {sourceDimensions.width > 0
                ? `${sourceDimensions.width} × ${sourceDimensions.height}`
                : 'Not bound'}
            </div>
          </div>
          <div>
            <div className="text-[#94A3B8]">Viewport</div>
            <div className="font-mono tabular-nums font-semibold text-[#F8FAFC] mt-1">
              {renderedDimensions.width} × {renderedDimensions.height}
            </div>
          </div>
          <div>
            <div className="text-[#94A3B8]">Scale (X / Y)</div>
            <div className="font-mono tabular-nums font-semibold text-[#F8FAFC] mt-1">
              {scaleX} / {scaleY}
            </div>
          </div>
          <div>
            <div className="text-[#94A3B8]">Inference time</div>
            <div className="font-mono tabular-nums font-bold text-sm text-[#F59E0B] mt-0.5">
              {cvFrame.frame_id > 0 ? `${cvFrame.inference_ms} ms` : 'Not measured'}
            </div>
          </div>
          <div>
            <div className="text-[#94A3B8]">Frame age</div>
            <div
              className={`font-mono tabular-nums font-bold text-sm mt-0.5 ${
                cvFrame.frame_id === 0
                  ? 'text-[#94A3B8]'
                  : frameAgeMs < 500
                  ? 'text-[#38BDF8]'
                  : frameAgeMs < 2000
                  ? 'text-[#F59E0B]'
                  : 'text-[#FDA4AF]'
              }`}
            >
              {cvFrame.frame_id > 0 ? `${frameAgeMs} ms` : 'Idle'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <div className="text-[11px] text-[#CBD5E1]">Raw detections</div>
            <div
              className={`sf-kpi text-xl mt-0.5 ${
                cvFrame.detections.length > 0 ? 'text-[#38BDF8]' : 'text-[#94A3B8]'
              }`}
            >
              {cvFrame.detections.length}
            </div>
            <div className="text-[10px] font-mono tabular-nums text-[#94A3B8]">
              conf ≥ {Math.round(confidenceThreshold * 100)}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#CBD5E1]">Persons</div>
            <div
              className={`sf-kpi text-xl mt-0.5 ${
                cvFrame.person_count > 0 ? 'text-[#38BDF8]' : 'text-[#94A3B8]'
              }`}
            >
              {cvFrame.person_count}
            </div>
            <div className="text-[10px] font-mono text-[#94A3B8]">Class: Person</div>
          </div>
          <div>
            <div className="text-[11px] text-[#CBD5E1]">Active tracks</div>
            <div
              className={`sf-kpi text-xl mt-0.5 ${
                cvFrame.tracked_person_count > 0 ? 'text-[#F59E0B]' : 'text-[#94A3B8]'
              }`}
            >
              {cvFrame.tracked_person_count}
            </div>
            <div className="text-[10px] font-mono tabular-nums text-[#94A3B8]">
              {trackerLabel} · IoU {Math.round(iouThreshold * 100)}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#CBD5E1]">Poses</div>
            <div
              className={`sf-kpi text-xl mt-0.5 ${
                cvFrame.poses.length > 0 ? 'text-[#F59E0B]' : 'text-[#94A3B8]'
              }`}
            >
              {cvFrame.poses.length}
            </div>
            <div className="text-[10px] font-mono text-[#94A3B8]">
              {isBrowserCocoSsd ? 'Backend YOLOv8' : '17 Keypoints'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#CBD5E1]">Faces</div>
            <div className="sf-kpi text-xl mt-0.5 text-[#94A3B8]">{cvFrame.faces.length}</div>
            <div className="text-[10px] font-mono text-[#94A3B8]">Disabled</div>
          </div>
        </div>

        {cvFrame.detections.length > 0 ? (
          <div className="rounded-[8px] bg-[#131925] border border-[#3B82F6]/30 p-3.5 space-y-2 font-mono text-[11px]">
            <div className="font-sans font-semibold text-[#38BDF8] flex items-center justify-between">
              <span>Authoritative frame coordinates</span>
              <span className="font-mono text-[#94A3B8] font-normal">Current frame only</span>
            </div>
            <div className="divide-y divide-[rgba(226,232,240,0.08)]">
              {cvFrame.detections.map((det, i) => (
                <div
                  key={`${det.track_id ?? 'untracked'}-${i}`}
                  className="py-1.5 flex flex-wrap items-center justify-between gap-2 text-[#F8FAFC]"
                >
                  <div>
                    <span className="font-bold text-[#38BDF8]">{det.class_name}</span> ·{' '}
                    <span className="tabular-nums font-bold">
                      {Math.round(det.confidence * 100)}%
                    </span>{' '}
                    · Track <span className="font-bold">#{det.track_id ?? 'None'}</span>
                  </div>
                  <div className="text-[#CBD5E1] tabular-nums">
                    [{Math.round(det.x1)}, {Math.round(det.y1)}, {Math.round(det.x2)},{' '}
                    {Math.round(det.y2)}] px
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-[8px] bg-[#131925] border border-[rgba(226,232,240,0.12)] px-3.5 py-2.5 text-[11px] text-[#CBD5E1] flex flex-wrap items-center justify-between gap-2 font-mono">
            <span>Frame state: Empty (detections: [], poses: [], faces: [])</span>
            <span className="text-[#38BDF8] font-semibold">Overlay cleared</span>
          </div>
        )}
      </div>
    </section>
  );
}
