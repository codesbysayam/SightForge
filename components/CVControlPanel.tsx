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
  title = 'Detection and tracker parameters',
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
      ? 'Synced to YOLOv8 backend and local engine'
      : backendSyncState === 'error'
      ? 'Local engine active · Backend sync unavailable'
      : 'Browser edge engine active · Applied immediately';

  return (
    <section
      aria-label="Inference parameter controls"
      className="sf-panel overflow-hidden"
    >
      <div className="sf-panel__header flex-col sm:flex-row sm:items-center items-start gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={15} className="text-[#ECD06F] shrink-0" />
            <h2 className="text-sm font-bold text-[#F4F4ED] tracking-[-0.02em]">{title}</h2>
          </div>
          <p className="text-xs text-[#B4B8A5] leading-relaxed">{subtitle}</p>
        </div>

        <button
          type="button"
          onClick={resetDefaults}
          disabled={!isDirty}
          className="sf-button sf-button--secondary text-xs min-h-[36px] py-1.5 px-3 shrink-0"
        >
          <RotateCcw size={13} />
          <span>Reset defaults</span>
        </button>
      </div>

      <div className={compact ? 'p-4 space-y-5' : 'p-5 space-y-6'}>
        {/* Presets Segmented Control */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#F4F4ED]">Tuning profile</div>
            <div className="text-[11px] text-[#B4B8A5] mt-0.5">
              Preset threshold pairs for precision or recall priority
            </div>
          </div>
          <div
            role="group"
            aria-label="Detection threshold presets"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[7.2px] bg-[#282C20] border border-[rgba(244,244,237,0.16)] self-start sm:self-auto"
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
                  className={`px-3 py-1.5 rounded-[5.5px] text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#D2FF00] text-[#282C20]'
                      : 'text-[#DDE1D2] hover:text-[#F4F4ED] hover:bg-[#3A402E]'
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
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="cv-confidence-slider"
                className="text-xs font-semibold text-[#F4F4ED]"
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
                  className="w-16 min-h-[34px] px-2 py-1 rounded-[7.2px] border border-[rgba(244,244,237,0.16)] bg-[#282C20] focus:bg-[#1C1F16] focus:border-[#D2FF00] text-right font-mono tabular-nums text-xs font-semibold text-[#F4F4ED] transition-colors"
                />
                <span className="font-mono tabular-nums text-xs font-semibold text-[#D2FF00] w-10 text-right">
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

            <div className="flex items-center justify-between text-[11px] text-[#B4B8A5] font-mono tabular-nums">
              <span>0.05 Sensitive</span>
              <span>0.50</span>
              <span>0.95 Strict</span>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="cv-iou-slider"
                className="text-xs font-semibold text-[#F4F4ED]"
              >
                IoU threshold (NMS and matching)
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
                  className="w-16 min-h-[34px] px-2 py-1 rounded-[7.2px] border border-[rgba(244,244,237,0.16)] bg-[#282C20] focus:bg-[#1C1F16] focus:border-[#D2FF00] text-right font-mono tabular-nums text-xs font-semibold text-[#F4F4ED] transition-colors"
                />
                <span className="font-mono tabular-nums text-xs font-semibold text-[#D2FF00] w-10 text-right">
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

            <div className="flex items-center justify-between text-[11px] text-[#B4B8A5] font-mono tabular-nums">
              <span>0.05 Strict NMS</span>
              <span>0.45</span>
              <span>0.95 Permissive</span>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[rgba(244,244,237,0.1)] flex flex-wrap items-center justify-between gap-2 text-xs text-[#DDE1D2]">
          <div className="flex flex-wrap items-center gap-2">
            <span>{syncStatusText}</span>
            <span aria-hidden="true" className="text-[rgba(244,244,237,0.28)]">
              ·
            </span>
            <span className="font-mono tabular-nums text-[#F4F4ED]">
              conf {confidenceThreshold.toFixed(2)} / iou {iouThreshold.toFixed(2)}
            </span>
          </div>

          <span className="text-[11px] text-[#B4B8A5]">
            Profile:{' '}
            <strong className="font-semibold text-[#D2FF00]">
              {activePreset === 'custom'
                ? 'Custom'
                : CV_PRESETS.find((p) => p.key === activePreset)?.label}
            </strong>
          </span>
        </div>

        {backendSyncError && (
          <p role="alert" className="text-xs text-[#FF9B82]">
            Backend parameter sync failed ({backendSyncError}). Changes remain active in the
            local browser engine.
          </p>
        )}
      </div>
    </section>
  );
}
