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
  title = 'Detection & Tracker Parameters',
  subtitle = 'Real-time confidence filtering, NMS overlap suppression, and per-camera IoU matching',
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
      ? 'Local engine active · Backend sync unavailable'
      : 'Browser edge engine active · Applied immediately';

  return (
    <section
      aria-label="Inference Parameter Controls"
      className="sf-panel overflow-hidden"
    >
      {/* Header Row */}
      <div className="sf-panel__header flex-col sm:flex-row sm:items-center items-start">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={15} className="text-[#705500] shrink-0" />
            <h2 className="text-sm font-bold text-[#191B18] tracking-tight">
              {title}
            </h2>
          </div>
          <p className="text-xs text-[#555B53] leading-relaxed">{subtitle}</p>
        </div>

        <button
          type="button"
          onClick={resetDefaults}
          disabled={!isDirty}
          className="sf-button sf-button--secondary text-xs min-h-[36px] py-1.5 px-3"
        >
          <RotateCcw size={13} />
          <span>Reset defaults</span>
        </button>
      </div>

      <div className={compact ? 'p-4 space-y-5' : 'p-5 space-y-6'}>
        {/* Presets Segmented Control */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#191B18]">Tuning Profile</div>
            <div className="text-[11px] text-[#858A81] mt-0.5">
              Preset threshold pairs for precision or recall priority
            </div>
          </div>
          <div
            role="group"
            aria-label="Detection threshold presets"
            className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#F0F1EB] border border-[#DFE1D9] self-start sm:self-auto"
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
                  className={`px-3 py-1.5 rounded-[7px] text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-white text-[#191B18] shadow-xs font-semibold'
                      : 'text-[#555B53] hover:text-[#191B18]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Real-Time Sliders & Numeric Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Confidence Threshold Control */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="cv-confidence-slider"
                className="text-xs font-semibold text-[#191B18]"
              >
                Confidence threshold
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
                  className="w-16 px-2 py-1 rounded-[8px] border border-[#DFE1D9] bg-[#F5F5F0] focus:bg-white focus:border-[#E8B900] text-right font-mono tabular-nums text-xs font-semibold text-[#191B18]"
                />
                <span className="font-mono tabular-nums text-xs font-semibold text-[#555B53] w-10 text-right">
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
              className="sf-range"
            />

            <div className="flex items-center justify-between text-[11px] text-[#858A81] font-mono tabular-nums">
              <span>0.05 Sensitive</span>
              <span>0.50</span>
              <span>0.95 Strict</span>
            </div>
          </div>

          {/* IoU Threshold Control */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="cv-iou-slider"
                className="text-xs font-semibold text-[#191B18]"
              >
                IoU threshold (NMS &amp; matching)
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
                  className="w-16 px-2 py-1 rounded-[8px] border border-[#DFE1D9] bg-[#F5F5F0] focus:bg-white focus:border-[#E8B900] text-right font-mono tabular-nums text-xs font-semibold text-[#191B18]"
                />
                <span className="font-mono tabular-nums text-xs font-semibold text-[#555B53] w-10 text-right">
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
              className="sf-range"
            />

            <div className="flex items-center justify-between text-[11px] text-[#858A81] font-mono tabular-nums">
              <span>0.05 Strict NMS</span>
              <span>0.45</span>
              <span>0.95 Permissive</span>
            </div>
          </div>
        </div>

        {/* Footer Summary Row */}
        <div className="pt-4 border-t border-[#EAECE5] flex flex-wrap items-center justify-between gap-2 text-xs text-[#555B53]">
          <div className="flex flex-wrap items-center gap-2">
            <span>{syncStatusText}</span>
            <span aria-hidden="true" className="text-[#C8CCC1]">
              ·
            </span>
            <span className="font-mono tabular-nums text-[#191B18]">
              conf {confidenceThreshold.toFixed(2)} / iou {iouThreshold.toFixed(2)}
            </span>
          </div>

          <span className="text-[11px] text-[#858A81]">
            Profile:{' '}
            <strong className="font-semibold text-[#191B18]">
              {activePreset === 'custom'
                ? 'Custom'
                : CV_PRESETS.find((p) => p.key === activePreset)?.label}
            </strong>
          </span>
        </div>

        {backendSyncError && (
          <p role="alert" className="text-xs text-[#9B2242]">
            Backend parameter sync failed ({backendSyncError}). Changes remain active in the
            local browser engine.
          </p>
        )}
      </div>
    </section>
  );
}
