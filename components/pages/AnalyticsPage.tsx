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
import { ArrowRight, BarChart3, Download } from 'lucide-react';
import { PageHeader, MetricCard, FilterBar, EmptyState, Button } from '../ui';
import { downloadTelemetrySamplesCsv } from '../../utils/csvExport';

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
        kicker="04 · CV Analytics · Telemetry"
        title="CV Analytics"
        accentText="telemetry."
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
            <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
              {summary.sampleCount} measured {summary.sampleCount === 1 ? 'frame' : 'frames'}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                downloadTelemetrySamplesCsv(
                  visibleSamples,
                  windowSize === 'all'
                    ? 'sightforge_telemetry'
                    : `sightforge_telemetry_last_${windowSize}`
                )
              }
              disabled={visibleSamples.length === 0}
              aria-label="Export real-time detection telemetry as CSV"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </Button>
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
                <h2 className="text-sm font-bold text-[#F8FAFC]">
                  Inference latency (ms)
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Measured frame inference duration across the selected sample window
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#F59E0B]">Unit: ms</span>
            </div>

            <div className="p-5 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={visibleSamples}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(226,232,240,0.1)" />
                  <XAxis
                    dataKey="timeLabel"
                    tick={{
                      fontSize: 11,
                      fill: '#94A3B8',
                      fontFamily:
                        'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, monospace',
                    }}
                  />
                  <YAxis
                    tick={{
                      fontSize: 11,
                      fill: '#94A3B8',
                      fontFamily:
                        'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, monospace',
                    }}
                    unit="ms"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#131925',
                      border: '1px solid rgba(226,232,240,0.2)',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                      fontFamily:
                        'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, monospace',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  />
                  <Legend
                    wrapperStyle={{
                      fontSize: '11px',
                      color: '#CBD5E1',
                      fontFamily:
                        'var(--font-inter), ui-sans-serif, system-ui, sans-serif',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="latencyMs"
                    name="Inference time (ms)"
                    stroke="#F59E0B"
                    fill="rgba(245, 158, 11, 0.16)"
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
                <h2 className="text-sm font-bold text-[#F8FAFC]">
                  Occupancy and visible tracks
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Verified person detections vs. active track IDs per frame
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#38BDF8]">Unit: count</span>
            </div>

            <div className="p-5 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={visibleSamples}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(226,232,240,0.1)" />
                  <XAxis
                    dataKey="timeLabel"
                    tick={{
                      fontSize: 11,
                      fill: '#94A3B8',
                      fontFamily:
                        'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, monospace',
                    }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{
                      fontSize: 11,
                      fill: '#94A3B8',
                      fontFamily:
                        'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, monospace',
                    }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#131925',
                      border: '1px solid rgba(226,232,240,0.2)',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                      fontFamily:
                        'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, monospace',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  />
                  <Legend
                    wrapperStyle={{
                      fontSize: '11px',
                      color: '#CBD5E1',
                      fontFamily:
                        'var(--font-inter), ui-sans-serif, system-ui, sans-serif',
                    }}
                  />
                  <Line
                    type="stepAfter"
                    dataKey="personCount"
                    name="Persons"
                    stroke="#38BDF8"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="stepAfter"
                    dataKey="trackedCount"
                    name="Tracked IDs"
                    stroke="#3B82F6"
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
