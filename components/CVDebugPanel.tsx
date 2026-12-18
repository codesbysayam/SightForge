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
      className="sf-panel border-[#E7B900]/75 overflow-hidden text-xs font-sans"
    >
      <div className="sf-panel__header">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-[8px] bg-[#FFF8E3] text-[#A66E12] shrink-0">
            <Bug size={15} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#1D241E]">
                Frame diagnostic telemetry
              </span>
              <span
                className={`text-[11px] font-mono font-semibold ${
                  isHealthy
                    ? 'text-[#245736]'
                    : isStale
                    ? 'text-[#B94747]'
                    : 'text-[#788178]'
                }`}
              >
                · {isHealthy ? 'Active' : isStale ? 'Stale' : 'Idle'}
              </span>
            </div>
            <div className="text-[11px] text-[#586258] truncate">
              {cameraName} · Stream <span className="font-mono">{cvFrame.stream_id}</span> · Frame{' '}
              <span className="font-mono">
                {cvFrame.frame_id > 0 ? `#${cvFrame.frame_id}` : 'Awaiting'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline text-[11px] font-mono text-[#586258]">
            {cvFrame.model} · {cvFrame.device.toUpperCase()}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-[8px] text-[#586258] hover:text-[#1D241E] hover:bg-[#F0F2ED] transition-colors cursor-pointer"
              aria-label="Close diagnostic panel"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      <div className="p-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-[11px] pb-4 border-b border-[#EAECE6]">
          <div>
            <div className="text-[#788178]">Frame ID</div>
            <div className="font-mono tabular-nums font-bold text-sm text-[#1D241E] mt-0.5">
              {cvFrame.frame_id > 0 ? `#${cvFrame.frame_id}` : 'Idle'}
            </div>
          </div>
          <div>
            <div className="text-[#788178]">Source</div>
            <div className="font-mono tabular-nums font-semibold text-[#1D241E] mt-1">
              {sourceDimensions.width > 0
                ? `${sourceDimensions.width} × ${sourceDimensions.height}`
                : 'Not bound'}
            </div>
          </div>
          <div>
            <div className="text-[#788178]">Viewport</div>
            <div className="font-mono tabular-nums font-semibold text-[#1D241E] mt-1">
              {renderedDimensions.width} × {renderedDimensions.height}
            </div>
          </div>
          <div>
            <div className="text-[#788178]">Scale (X / Y)</div>
            <div className="font-mono tabular-nums font-semibold text-[#1D241E] mt-1">
              {scaleX} / {scaleY}
            </div>
          </div>
          <div>
            <div className="text-[#788178]">Inference time</div>
            <div className="font-mono tabular-nums font-bold text-sm text-[#2A4E73] mt-0.5">
              {cvFrame.frame_id > 0 ? `${cvFrame.inference_ms} ms` : 'Not measured'}
            </div>
          </div>
          <div>
            <div className="text-[#788178]">Frame age</div>
            <div
              className={`font-mono tabular-nums font-bold text-sm mt-0.5 ${
                cvFrame.frame_id === 0
                  ? 'text-[#788178]'
                  : frameAgeMs < 500
                  ? 'text-[#245736]'
                  : frameAgeMs < 2000
                  ? 'text-[#A66E12]'
                  : 'text-[#B94747]'
              }`}
            >
              {cvFrame.frame_id > 0 ? `${frameAgeMs} ms` : 'Idle'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <div className="text-[11px] text-[#586258]">Raw detections</div>
            <div
              className={`sf-kpi text-xl mt-0.5 ${
                cvFrame.detections.length > 0 ? 'text-[#245736]' : 'text-[#788178]'
              }`}
            >
              {cvFrame.detections.length}
            </div>
            <div className="text-[10px] font-mono tabular-nums text-[#788178]">
              conf ≥ {Math.round(confidenceThreshold * 100)}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#586258]">Persons</div>
            <div
              className={`sf-kpi text-xl mt-0.5 ${
                cvFrame.person_count > 0 ? 'text-[#245736]' : 'text-[#788178]'
              }`}
            >
              {cvFrame.person_count}
            </div>
            <div className="text-[10px] font-mono text-[#788178]">Class: Person</div>
          </div>
          <div>
            <div className="text-[11px] text-[#586258]">Active tracks</div>
            <div
              className={`sf-kpi text-xl mt-0.5 ${
                cvFrame.tracked_person_count > 0 ? 'text-[#A66E12]' : 'text-[#788178]'
              }`}
            >
              {cvFrame.tracked_person_count}
            </div>
            <div className="text-[10px] font-mono tabular-nums text-[#788178]">
              {trackerLabel} · IoU {Math.round(iouThreshold * 100)}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#586258]">Poses</div>
            <div
              className={`sf-kpi text-xl mt-0.5 ${
                cvFrame.poses.length > 0 ? 'text-[#A66E12]' : 'text-[#788178]'
              }`}
            >
              {cvFrame.poses.length}
            </div>
            <div className="text-[10px] font-mono text-[#788178]">
              {isBrowserCocoSsd ? 'Backend YOLOv8' : '17 Keypoints'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#586258]">Faces</div>
            <div className="sf-kpi text-xl mt-0.5 text-[#788178]">{cvFrame.faces.length}</div>
            <div className="text-[10px] font-mono text-[#788178]">Disabled</div>
          </div>
        </div>

        {cvFrame.detections.length > 0 ? (
          <div className="rounded-[10px] bg-[#EDF6EF]/75 border border-[#397B50]/25 p-3.5 space-y-2 font-mono text-[11px]">
            <div className="font-sans font-semibold text-[#245736] flex items-center justify-between">
              <span>Authoritative frame coordinates</span>
              <span className="font-mono text-[#586258] font-normal">Current frame only</span>
            </div>
            <div className="divide-y divide-[#397B50]/15">
              {cvFrame.detections.map((det, i) => (
                <div
                  key={`${det.track_id ?? 'untracked'}-${i}`}
                  className="py-1.5 flex flex-wrap items-center justify-between gap-2 text-[#1D241E]"
                >
                  <div>
                    <span className="font-bold text-[#245736]">{det.class_name}</span> ·{' '}
                    <span className="tabular-nums font-bold">
                      {Math.round(det.confidence * 100)}%
                    </span>{' '}
                    · Track <span className="font-bold">#{det.track_id ?? 'None'}</span>
                  </div>
                  <div className="text-[#586258] tabular-nums">
                    [{Math.round(det.x1)}, {Math.round(det.y1)}, {Math.round(det.x2)},{' '}
                    {Math.round(det.y2)}] px
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-[10px] bg-[#F6F7F3] border border-[#EAECE6] px-3.5 py-2.5 text-[11px] text-[#586258] flex flex-wrap items-center justify-between gap-2 font-mono">
            <span>Frame state: Empty (detections: [], poses: [], faces: [])</span>
            <span className="text-[#245736] font-semibold">Overlay cleared</span>
          </div>
        )}
      </div>
    </section>
  );
}
