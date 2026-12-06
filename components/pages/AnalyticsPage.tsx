'use client';

import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ArrowRight } from 'lucide-react';

export interface TelemetrySample {
  id: number;
  timeLabel: string;
  latencyMs: number;
  fps: number | null;
  personCount: number;
  trackedCount: number;
  streamId: string;
}

export interface AnalyticsPageProps {
  samples: TelemetrySample[];
  engineLabel: string;
  onOpenLiveCameras: () => void;
}

type SampleWindow = 'all' | '20' | '10';

export default function AnalyticsPage({
  samples,
  engineLabel,
  onOpenLiveCameras,
}: AnalyticsPageProps) {
  const [windowSize, setWindowSize] = useState<SampleWindow>('all');

  const visibleSamples = useMemo(() => {
    if (windowSize === '20') return samples.slice(-20);
    if (windowSize === '10') return samples.slice(-10);
    return samples;
  }, [samples, windowSize]);

  const activeStreams = useMemo(
    () => Array.from(new Set(visibleSamples.map((s) => s.streamId))),
    [visibleSamples]
  );

  const summary = useMemo(() => {
    if (visibleSamples.length === 0) {
      return {
        avgLatencyMs: null as number | null,
        avgFps: null as number | null,
        peakPersons: 0,
        sampleCount: 0,
      };
    }

    const totalLatency = visibleSamples.reduce((sum, s) => sum + s.latencyMs, 0);
    const fpsSamples = visibleSamples.filter(
      (s): s is TelemetrySample & { fps: number } => s.fps !== null
    );
    const avgFps =
      fpsSamples.length > 0
        ? Math.round(
            (fpsSamples.reduce((sum, s) => sum + s.fps, 0) / fpsSamples.length) * 10
          ) / 10
        : null;
    const peakPersons = visibleSamples.reduce(
      (max, s) => Math.max(max, s.personCount),
      0
    );

    return {
      avgLatencyMs: Math.round((totalLatency / visibleSamples.length) * 10) / 10,
      avgFps,
      peakPersons,
      sampleCount: visibleSamples.length,
    };
  }, [visibleSamples]);

  return (
    <div className="space-y-6">
      {/* Editorial Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#858A81] tracking-[0.04em]">
            Intelligence / Telemetry
          </div>
          <h1 className="text-[30px] sm:text-[36px] font-extrabold tracking-[-0.03em] text-[#191B18] leading-[1.08]">
            CV Analytics
          </h1>
          <p className="text-sm text-[#555B53]">
            Measured inference duration, throughput, and person occupancy from your active
            browser session ({engineLabel}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Analytics sample window"
            className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#F0F1EB] border border-[#DFE1D9]"
          >
            {(
              [
                { key: 'all', label: 'All (max 60)' },
                { key: '20', label: 'Last 20' },
                { key: '10', label: 'Last 10' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setWindowSize(opt.key)}
                className={`px-3 py-1.5 rounded-[7px] text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                  windowSize === opt.key
                    ? 'bg-white text-[#191B18] font-semibold shadow-2xs'
                    : 'text-[#555B53] hover:text-[#191B18]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="text-xs font-mono tabular-nums text-[#858A81]">
            {summary.sampleCount} measured {summary.sampleCount === 1 ? 'frame' : 'frames'}
          </span>
        </div>
      </div>

      {/* Measured KPI Row */}
      <section
        aria-label="Measured session metrics"
        className="sf-panel grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 sm:divide-x divide-[#EAECE5] overflow-hidden"
      >
        <div className="p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Average latency</div>
          <div className="sf-kpi-lg text-[32px] text-[#2B527A]">
            {summary.avgLatencyMs !== null ? `${summary.avgLatencyMs} ms` : '-- ms'}
          </div>
          <div className="text-[11px] text-[#858A81]">Per processed frame</div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Average FPS</div>
          <div className="sf-kpi-lg text-[32px] text-[#24633C]">
            {summary.avgFps !== null ? summary.avgFps : '--'}
          </div>
          <div className="text-[11px] text-[#858A81]">Live hardware stream only</div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Peak persons</div>
          <div className="sf-kpi-lg text-[32px] text-[#191B18]">
            {summary.sampleCount > 0 ? summary.peakPersons : '--'}
          </div>
          <div className="text-[11px] text-[#858A81]">Maximum in selected window</div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Source attribution</div>
          <div className="font-mono text-sm font-bold text-[#191B18] pt-2 truncate">
            {activeStreams.length > 0 ? activeStreams.join(', ') : 'No active source'}
          </div>
          <div className="text-[11px] text-[#858A81]">Real-time client session</div>
        </div>
      </section>

      {visibleSamples.length > 1 ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Inference Latency Chart */}
          <section className="sf-panel overflow-hidden">
            <div className="sf-panel__header">
              <div>
                <h2 className="text-sm font-bold text-[#191B18]">
                  Inference latency (ms)
                </h2>
                <p className="text-xs text-[#555B53] mt-0.5">
                  Measured frame inference duration in milliseconds
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#2B527A]">Measured ms</span>
            </div>

            <div className="p-5 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={visibleSamples}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAECE5" />
                  <XAxis dataKey="timeLabel" tick={{ fontSize: 11, fill: '#555B53' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#555B53' }} unit="ms" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #DFE1D9',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="latencyMs"
                    name="Latency (ms)"
                    stroke="#5279A4"
                    fill="#EAF0F7"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Detected Persons & Active Tracks Chart */}
          <section className="sf-panel overflow-hidden">
            <div className="sf-panel__header">
              <div>
                <h2 className="text-sm font-bold text-[#191B18]">
                  Occupancy &amp; visible tracks
                </h2>
                <p className="text-xs text-[#555B53] mt-0.5">
                  Verified person detections vs. tracked IDs per frame
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#24633C]">Zero-ghost count</span>
            </div>

            <div className="p-5 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={visibleSamples}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAECE5" />
                  <XAxis dataKey="timeLabel" tick={{ fontSize: 11, fill: '#555B53' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#555B53' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #DFE1D9',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="stepAfter"
                    dataKey="personCount"
                    name="Persons"
                    stroke="#42845A"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="stepAfter"
                    dataKey="trackedCount"
                    name="Tracked IDs"
                    stroke="#E8B900"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      ) : (
        <div className="sf-panel p-12 text-center space-y-3">
          <p className="text-sm font-bold text-[#191B18]">
            No live telemetry samples captured yet
          </p>
          <p className="text-xs text-[#555B53] max-w-md mx-auto leading-relaxed">
            SIGHTFORGE never renders synthetic or placeholder charts. Start your local
            hardware camera or inspect the static demo frame in Live Cameras to stream real
            latency and occupancy telemetry here.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenLiveCameras}
              className="sf-button sf-button--primary"
            >
              <span>Open live cameras</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
