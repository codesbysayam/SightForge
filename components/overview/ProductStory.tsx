'use client';

import React from 'react';
import {
  ArrowRight,
  Camera,
  Cpu,
  Layers,
  Activity,
  SlidersHorizontal,
} from 'lucide-react';
import Reveal from '../motion/Reveal';

interface ProductStoryProps {
  onOpenLiveCameras: () => void;
  onOpenSettings: () => void;
  onOpenEdgeEngine?: () => void;
}

const STORY_SCENES = [
  {
    index: '01',
    stage: 'See',
    title: 'User-Controlled Camera Acquisition',
    summary:
      'Acquires local browser video via getUserMedia only after explicit click, defaulting to 1280x720 at 30fps with automatic constraint fallback and clean track teardown.',
    outcome: 'Zero background capture',
    icon: Camera,
  },
  {
    index: '02',
    stage: 'Detect',
    title: 'Modular Browser Edge Inference',
    summary:
      'Loads pre-bundled modular TensorFlow.js packages and COCO-SSD Lite locally with WebGL acceleration and automatic CPU fallback, requiring no external API keys.',
    outcome: 'Browser-local execution',
    icon: Cpu,
  },
  {
    index: '03',
    stage: 'Track',
    title: 'Isolated Per-Camera Tracking',
    summary:
      'Applies non-maximum suppression and per-camera greedy IoU matching in-browser, or connects to optional Ultralytics YOLOv8 and ByteTrack for multi-channel RTSP.',
    outcome: 'No cross-camera ID drift',
    icon: Layers,
  },
  {
    index: '04',
    stage: 'Understand',
    title: 'Atomic Zero-Ghost Frame State',
    summary:
      'Every inference tick replaces frame state atomically using monotonic frame IDs, stream-mismatch rejection, stale-frame expiry, and immediate empty-scene clearing.',
    outcome: 'Truthful current-frame counts',
    icon: Activity,
  },
  {
    index: '05',
    stage: 'Operate',
    title: 'Real-Time Threshold Governance',
    summary:
      'Tune confidence and IoU thresholds across Live Cameras and System Settings with immediate effect on active streams, alert rules, and live diagnostic overlays.',
    outcome: 'Instant operator control',
    icon: SlidersHorizontal,
  },
] as const;

export default function ProductStory({
  onOpenLiveCameras,
  onOpenSettings,
  onOpenEdgeEngine,
}: ProductStoryProps) {
  return (
    <section aria-label="SIGHTFORGE Product Overview" className="space-y-8">
      <div className="sf-panel overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-7">
            <div className="space-y-4">
              <div className="text-xs font-semibold tracking-[0.04em] text-[#A66E12]">
                Workspace / Platform Overview
              </div>
              <h1 className="text-[32px] sm:text-[40px] font-extrabold tracking-[-0.035em] text-[#1D241E] leading-[1.06]">
                See. Track. Understand.
              </h1>
              <p className="text-sm sm:text-[15px] text-[#586258] leading-relaxed max-w-xl">
                A light-first computer vision operations console built for transparent,
                verifiable person detection. Run browser-local COCO-SSD inference immediately
                on your webcam or connect an optional FastAPI YOLOv8 backend for RTSP and
                anatomical pose pipelines.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenLiveCameras}
                className="sf-button sf-button--primary"
              >
                <span>Open live cameras</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="sf-button sf-button--secondary"
              >
                <span>Tune thresholds</span>
              </button>
              {onOpenEdgeEngine && (
                <button
                  type="button"
                  onClick={onOpenEdgeEngine}
                  className="sf-button sf-button--ghost"
                >
                  <span>Inspect edge engine</span>
                </button>
              )}
            </div>
          </div>

          {/* Illustrative Scene Visual: Explicitly Labeled Static Sample */}
          <div className="lg:col-span-6 relative bg-[#171B18] border-t lg:border-t-0 lg:border-l border-[#DCE1D9] min-h-[280px] flex flex-col">
            <div className="relative flex-1 min-h-[240px] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/demo-workspace-frame.jpg"
                alt="Illustrative sunlit warehouse floor showing two pedestrians for static detection testing"
                className="w-full h-full object-cover"
              />
              <svg
                viewBox="0 0 1280 720"
                preserveAspectRatio="xMidYMid slice"
                aria-hidden="true"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <rect
                  x="460"
                  y="278"
                  width="148"
                  height="275"
                  fill="rgba(57, 123, 80, 0.1)"
                  stroke="#397B50"
                  strokeWidth="3"
                />
                <rect
                  x="716"
                  y="272"
                  width="154"
                  height="292"
                  fill="rgba(57, 123, 80, 0.1)"
                  stroke="#397B50"
                  strokeWidth="3"
                />
              </svg>
            </div>
            <div className="px-5 py-3 bg-white border-t border-[#EAECE6] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#586258]">
              <span>DEMO / SAMPLE · Illustrative preview, not live camera telemetry</span>
              <span className="font-mono text-[#2A4E73] font-semibold">
                Static demo · 1280 × 720
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Five-Stage Vision Pipeline */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#1D241E] tracking-[-0.02em]">
              Five-stage vision pipeline
            </h2>
            <p className="text-xs text-[#586258] mt-0.5">
              Every frame flows through explicit acquisition, detection, tracking, state
              validation, and live operator control.
            </p>
          </div>
          <span className="text-xs font-mono text-[#788178]">Stages 01 to 05</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {STORY_SCENES.map((scene, idx) => {
            const Icon = scene.icon;
            return (
              <Reveal key={scene.index} delay={idx * 0.03} className="h-full">
                <article className="h-full p-5 sf-panel flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-[#A66E12]">
                        {scene.index}. {scene.stage}
                      </span>
                      <Icon size={15} className="text-[#788178]" />
                    </div>
                    <h3 className="text-sm font-bold text-[#1D241E] leading-snug">
                      {scene.title}
                    </h3>
                    <p className="text-xs text-[#586258] leading-relaxed">
                      {scene.summary}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#EAECE6] text-[11px] font-medium text-[#245736]">
                    {scene.outcome}
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
