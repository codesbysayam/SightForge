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
    }, 100);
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
      className="sf-panel border-[#D2FF00]/45 overflow-hidden text-xs font-sans"
    >
      <div className="sf-panel__header">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-[7.2px] bg-[#ECD06F]/16 border border-[#ECD06F]/35 text-[#ECD06F] shrink-0">
            <Bug size={15} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#F4F4ED]">
                Frame diagnostic telemetry
              </span>
              <span
                className={`text-[11px] font-mono font-semibold ${
                  isHealthy
                    ? 'text-[#D2FF00]'
                    : isStale
                    ? 'text-[#FF9B82]'
                    : 'text-[#B4B8A5]'
                }`}
              >
                · {isHealthy ? 'Active' : isStale ? 'Stale' : 'Idle'}
              </span>
            </div>
            <div className="text-[11px] text-[#DDE1D2] truncate">
              {cameraName} · Stream <span className="font-mono">{cvFrame.stream_id}</span> · Frame{' '}
              <span className="font-mono">
                {cvFrame.frame_id > 0 ? `#${cvFrame.frame_id}` : 'Awaiting'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline text-[11px] font-mono text-[#B4B8A5]">
            {cvFrame.model} · {cvFrame.device.toUpperCase()}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-[7.2px] text-[#B4B8A5] hover:text-[#F4F4ED] hover:bg-[#3A402E] transition-colors cursor-pointer"
              aria-label="Close diagnostic panel"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      <div className="p-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-[11px] pb-4 border-b border-[rgba(244,244,237,0.1)]">
          <div>
            <div className="text-[#B4B8A5]">Frame ID</div>
            <div className="font-mono tabular-nums font-bold text-sm text-[#F4F4ED] mt-0.5">
              {cvFrame.frame_id > 0 ? `#${cvFrame.frame_id}` : 'Idle'}
            </div>
          </div>
          <div>
            <div className="text-[#B4B8A5]">Source</div>
            <div className="font-mono tabular-nums font-semibold text-[#F4F4ED] mt-1">
              {sourceDimensions.width > 0
                ? `${sourceDimensions.width} × ${sourceDimensions.height}`
                : 'Not bound'}
            </div>
          </div>
          <div>
            <div className="text-[#B4B8A5]">Viewport</div>
            <div className="font-mono tabular-nums font-semibold text-[#F4F4ED] mt-1">
              {renderedDimensions.width} × {renderedDimensions.height}
            </div>
          </div>
          <div>
            <div className="text-[#B4B8A5]">Scale (X / Y)</div>
            <div className="font-mono tabular-nums font-semibold text-[#F4F4ED] mt-1">
              {scaleX} / {scaleY}
            </div>
          </div>
          <div>
            <div className="text-[#B4B8A5]">Inference time</div>
            <div className="font-mono tabular-nums font-bold text-sm text-[#ECD06F] mt-0.5">
              {cvFrame.frame_id > 0 ? `${cvFrame.inference_ms} ms` : 'Not measured'}
            </div>
          </div>
          <div>
            <div className="text-[#B4B8A5]">Frame age</div>
            <div
              className={`font-mono tabular-nums font-bold text-sm mt-0.5 ${
                cvFrame.frame_id === 0
                  ? 'text-[#B4B8A5]'
                  : frameAgeMs < 500
                  ? 'text-[#D2FF00]'
                  : frameAgeMs < 2000
                  ? 'text-[#ECD06F]'
                  : 'text-[#FF9B82]'
              }`}
            >
              {cvFrame.frame_id > 0 ? `${frameAgeMs} ms` : 'Idle'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <div className="text-[11px] text-[#DDE1D2]">Raw detections</div>
            <div
              className={`sf-kpi text-xl mt-0.5 ${
                cvFrame.detections.length > 0 ? 'text-[#D2FF00]' : 'text-[#B4B8A5]'
              }`}
            >
              {cvFrame.detections.length}
            </div>
            <div className="text-[10px] font-mono tabular-nums text-[#B4B8A5]">
              conf ≥ {Math.round(confidenceThreshold * 100)}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#DDE1D2]">Persons</div>
            <div
              className={`sf-kpi text-xl mt-0.5 ${
                cvFrame.person_count > 0 ? 'text-[#D2FF00]' : 'text-[#B4B8A5]'
              }`}
            >
              {cvFrame.person_count}
            </div>
            <div className="text-[10px] font-mono text-[#B4B8A5]">Class: Person</div>
          </div>
          <div>
            <div className="text-[11px] text-[#DDE1D2]">Active tracks</div>
            <div
              className={`sf-kpi text-xl mt-0.5 ${
                cvFrame.tracked_person_count > 0 ? 'text-[#ECD06F]' : 'text-[#B4B8A5]'
              }`}
            >
              {cvFrame.tracked_person_count}
            </div>
            <div className="text-[10px] font-mono tabular-nums text-[#B4B8A5]">
              {trackerLabel} · IoU {Math.round(iouThreshold * 100)}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#DDE1D2]">Poses</div>
            <div
              className={`sf-kpi text-xl mt-0.5 ${
                cvFrame.poses.length > 0 ? 'text-[#ECD06F]' : 'text-[#B4B8A5]'
              }`}
            >
              {cvFrame.poses.length}
            </div>
            <div className="text-[10px] font-mono text-[#B4B8A5]">
              {isBrowserCocoSsd ? 'Backend YOLOv8' : '17 Keypoints'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#DDE1D2]">Faces</div>
            <div className="sf-kpi text-xl mt-0.5 text-[#B4B8A5]">{cvFrame.faces.length}</div>
            <div className="text-[10px] font-mono text-[#B4B8A5]">Disabled</div>
          </div>
        </div>

        {cvFrame.detections.length > 0 ? (
          <div className="rounded-[7.2px] bg-[#282C20] border border-[#D2FF00]/30 p-3.5 space-y-2 font-mono text-[11px]">
            <div className="font-sans font-semibold text-[#D2FF00] flex items-center justify-between">
              <span>Authoritative frame coordinates</span>
              <span className="font-mono text-[#B4B8A5] font-normal">Current frame only</span>
            </div>
            <div className="divide-y divide-[rgba(244,244,237,0.1)]">
              {cvFrame.detections.map((det, i) => (
                <div
                  key={`${det.track_id ?? 'untracked'}-${i}`}
                  className="py-1.5 flex flex-wrap items-center justify-between gap-2 text-[#F4F4ED]"
                >
                  <div>
                    <span className="font-bold text-[#D2FF00]">{det.class_name}</span> ·{' '}
                    <span className="tabular-nums font-bold">
                      {Math.round(det.confidence * 100)}%
                    </span>{' '}
                    · Track <span className="font-bold">#{det.track_id ?? 'None'}</span>
                  </div>
                  <div className="text-[#DDE1D2] tabular-nums">
                    [{Math.round(det.x1)}, {Math.round(det.y1)}, {Math.round(det.x2)},{' '}
                    {Math.round(det.y2)}] px
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-[7.2px] bg-[#282C20] border border-[rgba(244,244,237,0.12)] px-3.5 py-2.5 text-[11px] text-[#DDE1D2] flex flex-wrap items-center justify-between gap-2 font-mono">
            <span>Frame state: Empty (detections: [], poses: [], faces: [])</span>
            <span className="text-[#D2FF00] font-semibold">Overlay cleared</span>
          </div>
        )}
      </div>
    </section>
  );
}
