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
  Legend,
} from 'recharts';
import { ArrowRight, BarChart3 } from 'lucide-react';
import { PageHeader, MetricCard, FilterBar, EmptyState, Button } from '../ui';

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
      <PageHeader
        kicker="Intelligence / Telemetry"
        title="CV Analytics"
        description={`Measured inference duration, throughput, and person occupancy from your active browser session (${engineLabel}).`}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <FilterBar
              ariaLabel="Analytics sample window"
              value={windowSize}
              onChange={setWindowSize}
              options={[
                { key: 'all', label: 'All (max 60)' },
                { key: '20', label: 'Last 20' },
                { key: '10', label: 'Last 10' },
              ]}
            />
            <span className="text-xs font-mono tabular-nums text-[#B4B8A5]">
              {summary.sampleCount} measured {summary.sampleCount === 1 ? 'frame' : 'frames'}
            </span>
          </div>
        }
      />

      {/* Measured KPI Row */}
      <section
        aria-label="Measured session metrics"
        className="sf-panel sf-kpi-strip overflow-hidden"
      >
        <MetricCard
          label="Average latency"
          value={summary.avgLatencyMs !== null ? `${summary.avgLatencyMs} ms` : 'Not measured'}
          caption="Per processed frame"
          valueTone={summary.avgLatencyMs !== null ? 'warning' : 'default'}
        />

        <MetricCard
          label="Average frame rate"
          value={summary.avgFps !== null ? `${summary.avgFps} FPS` : 'Live stream only'}
          caption="Hardware camera throughput"
          valueTone={summary.avgFps !== null ? 'green' : 'default'}
        />

        <MetricCard
          label="Peak persons"
          value={summary.sampleCount > 0 ? summary.peakPersons : 'No samples'}
          caption="Maximum in selected window"
          valueTone={summary.sampleCount > 0 ? 'green' : 'default'}
        />

        <MetricCard
          label="Source attribution"
          value={activeStreams.length > 0 ? activeStreams.join(', ') : 'No active source'}
          caption="Real-time client session"
        />
      </section>

      {visibleSamples.length > 1 ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <section className="sf-panel overflow-hidden min-w-0">
            <div className="sf-panel__header">
              <div>
                <h2 className="text-sm font-bold text-[#F4F4ED]">
                  Inference latency (ms)
                </h2>
                <p className="text-xs text-[#B4B8A5] mt-0.5">
                  Measured frame inference duration across the selected sample window
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#ECD06F]">Unit: ms</span>
            </div>

            <div className="p-5 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={visibleSamples}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(244,244,237,0.12)" />
                  <XAxis dataKey="timeLabel" tick={{ fontSize: 11, fill: '#B4B8A5' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#B4B8A5' }} unit="ms" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#282C20',
                      border: '1px solid rgba(244,244,237,0.22)',
                      borderRadius: '7.2px',
                      color: '#F4F4ED',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', color: '#DDE1D2' }} />
                  <Area
                    type="monotone"
                    dataKey="latencyMs"
                    name="Inference time (ms)"
                    stroke="#ECD06F"
                    fill="rgba(236, 208, 111, 0.16)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="sf-panel overflow-hidden min-w-0">
            <div className="sf-panel__header">
              <div>
                <h2 className="text-sm font-bold text-[#F4F4ED]">
                  Occupancy and visible tracks
                </h2>
                <p className="text-xs text-[#B4B8A5] mt-0.5">
                  Verified person detections vs. active track IDs per frame
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#D2FF00]">Unit: count</span>
            </div>

            <div className="p-5 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={visibleSamples}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(244,244,237,0.12)" />
                  <XAxis dataKey="timeLabel" tick={{ fontSize: 11, fill: '#B4B8A5' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#B4B8A5' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#282C20',
                      border: '1px solid rgba(244,244,237,0.22)',
                      borderRadius: '7.2px',
                      color: '#F4F4ED',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', color: '#DDE1D2' }} />
                  <Line
                    type="stepAfter"
                    dataKey="personCount"
                    name="Persons"
                    stroke="#D2FF00"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="stepAfter"
                    dataKey="trackedCount"
                    name="Tracked IDs"
                    stroke="#DF6C4F"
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
        <div className="sf-panel">
          <EmptyState
            icon={<BarChart3 size={18} />}
            title="No live telemetry samples captured yet"
            description="SIGHTFORGE never renders synthetic or placeholder charts. Start your local hardware camera or inspect the static demo frame in Live Cameras to stream real latency and occupancy telemetry here."
            action={
              <Button variant="primary" onClick={onOpenLiveCameras}>
                <span>Open live cameras</span>
                <ArrowRight size={14} />
              </Button>
            }
          />
        </div>
      )}
    </div>
  );
}
