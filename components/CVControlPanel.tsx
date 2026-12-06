'use client';

import React from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  CV_PRESETS,
  MAX_THRESHOLD,
  MIN_THRESHOLD,
  useCVSettings,
} from '../context/CVSettingsContext';

interface CVControlPanelProps {
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

export default function CVControlPanel({
  title = 'YOLOv8 Inference Parameters',
  subtitle = 'Live confidence filtering, NMS overlap suppression, and tracker IoU matching',
  compact = false,
}: CVControlPanelProps) {
  const {
    confidenceThreshold,
    iouThreshold,
    activePreset,
    isDirty,
    backendSyncState,
    backendSyncError,
    setConfidenceThreshold,
    setIouThreshold,
    applyPreset,
    resetDefaults,
  } = useCVSettings();

  const syncStatusText =
    backendSyncState === 'syncing'
      ? 'Syncing to YOLOv8 backend...'
      : backendSyncState === 'synced'
      ? 'Synced to YOLOv8 backend & local engine'
      : backendSyncState === 'error'
      ? `Local engine active · Backend sync error`
      : 'Client edge engine active · Real-time apply';

  return (
    <section
      aria-label="YOLOv8 Inference Parameter Controls"
      className={`rounded-xl bg-white border border-[#D9DCD5] ${
        compact ? 'p-4 space-y-4' : 'p-5 space-y-5'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[#ECEEEA]">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={15} className="text-[#8A6700] shrink-0" />
            <h2 className="text-sm font-semibold text-[#1B1D1A] tracking-tight">
              {title}
            </h2>
          </div>
          <p className="text-xs text-[#555B55] leading-relaxed">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={resetDefaults}
            disabled={!isDirty}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D9DCD5] bg-[#F7F7F3] hover:bg-[#ECEEEA] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-medium text-[#1B1D1A] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E7B900]"
          >
            <RotateCcw size={13} />
            <span>Reset Defaults</span>
          </button>
        </div>
      </div>

      {/* Presets Segmented Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="text-xs font-medium text-[#555B55]">Tuning Profile</div>
        <div
          role="group"
          aria-label="Detection threshold presets"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F2F3EF] border border-[#E2E5DE] self-start sm:self-auto"
        >
          {CV_PRESETS.map((preset) => {
            const isSelected = activePreset === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => applyPreset(preset.key)}
                title={preset.description}
                aria-pressed={isSelected}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E7B900] ${
                  isSelected
                    ? 'bg-white text-[#1B1D1A] shadow-xs font-semibold'
                    : 'text-[#555B55] hover:text-[#1B1D1A]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Real-Time Sliders & Precise Numeric Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Confidence Threshold Control */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="cv-confidence-slider"
              className="text-xs font-semibold text-[#1B1D1A]"
            >
              Confidence Threshold
            </label>
            <div className="flex items-center gap-2">
              <input
                aria-label="Confidence threshold numeric value"
                type="number"
                min={MIN_THRESHOLD}
                max={MAX_THRESHOLD}
                step={0.01}
                value={confidenceThreshold.toFixed(2)}
                onChange={(e) => {
                  const parsed = parseFloat(e.target.value);
                  if (!Number.isNaN(parsed)) {
                    setConfidenceThreshold(parsed);
                  }
                }}
                className="w-16 px-2 py-1 rounded-md border border-[#D9DCD5] bg-[#F7F7F3] focus:bg-white focus:border-[#E7B900] focus:outline-none text-right font-mono tabular-nums text-xs font-semibold text-[#1B1D1A]"
              />
              <span className="font-mono tabular-nums text-xs text-[#555B55] w-10 text-right">
                {Math.round(confidenceThreshold * 100)}%
              </span>
            </div>
          </div>

          <input
            id="cv-confidence-slider"
            type="range"
            min={MIN_THRESHOLD}
            max={MAX_THRESHOLD}
            step={0.01}
            value={confidenceThreshold}
            onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
            className="w-full h-2 accent-[#E7B900] cursor-pointer"
          />

          <div className="flex items-center justify-between text-[11px] text-[#555B55] font-mono tabular-nums">
            <span>0.05 (Sensitive)</span>
            <span>0.50</span>
            <span>0.95 (Strict)</span>
          </div>
        </div>

        {/* IoU Threshold Control */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="cv-iou-slider"
              className="text-xs font-semibold text-[#1B1D1A]"
            >
              IoU Threshold (NMS &amp; Tracking)
            </label>
            <div className="flex items-center gap-2">
              <input
                aria-label="IoU threshold numeric value"
                type="number"
                min={MIN_THRESHOLD}
                max={MAX_THRESHOLD}
                step={0.01}
                value={iouThreshold.toFixed(2)}
                onChange={(e) => {
                  const parsed = parseFloat(e.target.value);
                  if (!Number.isNaN(parsed)) {
                    setIouThreshold(parsed);
                  }
                }}
                className="w-16 px-2 py-1 rounded-md border border-[#D9DCD5] bg-[#F7F7F3] focus:bg-white focus:border-[#E7B900] focus:outline-none text-right font-mono tabular-nums text-xs font-semibold text-[#1B1D1A]"
              />
              <span className="font-mono tabular-nums text-xs text-[#555B55] w-10 text-right">
                {Math.round(iouThreshold * 100)}%
              </span>
            </div>
          </div>

          <input
            id="cv-iou-slider"
            type="range"
            min={MIN_THRESHOLD}
            max={MAX_THRESHOLD}
            step={0.01}
            value={iouThreshold}
            onChange={(e) => setIouThreshold(parseFloat(e.target.value))}
            className="w-full h-2 accent-[#E7B900] cursor-pointer"
          />

          <div className="flex items-center justify-between text-[11px] text-[#555B55] font-mono tabular-nums">
            <span>0.05 (Aggressive NMS)</span>
            <span>0.45</span>
            <span>0.95 (Permissive)</span>
          </div>
        </div>
      </div>

      {/* Quiet Unboxed Footer Metadata Row */}
      <div className="pt-3 border-t border-[#ECEEEA] flex flex-wrap items-center justify-between gap-2 text-xs text-[#555B55]">
        <div className="flex flex-wrap items-center gap-2">
          <span>{syncStatusText}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-[#1B1D1A]">
            conf {confidenceThreshold.toFixed(2)} / iou {iouThreshold.toFixed(2)}
          </span>
        </div>

        <span className="text-[11px] text-[#555B55]">
          Profile:{' '}
          <strong className="font-semibold text-[#1B1D1A]">
            {activePreset === 'custom'
              ? 'Custom'
              : CV_PRESETS.find((p) => p.key === activePreset)?.label}
          </strong>
        </span>
      </div>

      {backendSyncError && (
        <p role="alert" className="text-xs text-[#9F1239]">
          Backend parameter sync failed ({backendSyncError}). Changes remain active in the
          local inference engine.
        </p>
      )}
    </section>
  );
}
