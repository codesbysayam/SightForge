'use client';

import React, { useMemo, useState } from 'react';
import { Download, Search, Trash2, ArrowRight } from 'lucide-react';
import type { ActivityEvent } from '../CameraStream';

export interface ActivityLogPageProps {
  events: ActivityEvent[];
  onClearEvents: () => void;
  onOpenLiveCameras: () => void;
}

type TimeRangeFilter = 'all' | '5m' | '15m';

export default function ActivityLogPage({
  events,
  onClearEvents,
  onOpenLiveCameras,
}: ActivityLogPageProps) {
  const [query, setQuery] = useState('');
  const [cameraFilter, setCameraFilter] = useState('all');
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>('all');

  const cameraNames = useMemo(
    () => Array.from(new Set(events.map((e) => e.cameraName))),
    [events]
  );

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    const maxAgeMs =
      timeRange === '5m' ? 5 * 60 * 1000 : timeRange === '15m' ? 15 * 60 * 1000 : null;

    return events.filter((evt) => {
      if (cameraFilter !== 'all' && evt.cameraName !== cameraFilter) {
        return false;
      }
      if (maxAgeMs !== null && evt.recordedAtMs && now - evt.recordedAtMs > maxAgeMs) {
        return false;
      }
      if (!q) return true;
      return (
        evt.cameraName.toLowerCase().includes(q) ||
        evt.className.toLowerCase().includes(q) ||
        String(evt.trackId).toLowerCase().includes(q) ||
        evt.timestamp.toLowerCase().includes(q)
      );
    });
  }, [events, query, cameraFilter, timeRange]);

  const handleExportCsv = () => {
    if (filteredEvents.length === 0) return;
    const header = ['timestamp', 'camera', 'event_type', 'class', 'track_id', 'confidence'];
    const rows = filteredEvents.map((e) => [
      e.timestamp,
      `"${e.cameraName.replace(/"/g, '""')}"`,
      'Detection',
      e.className,
      String(e.trackId),
      (e.confidence * 100).toFixed(1) + '%',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sightforge_activity_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Editorial Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#858A81] tracking-[0.04em]">
            Intelligence / Session Ledger
          </div>
          <h1 className="text-[30px] sm:text-[36px] font-extrabold tracking-[-0.03em] text-[#191B18] leading-[1.08]">
            Activity Log
          </h1>
          <p className="text-sm text-[#555B53]">
            Verified detection events recorded during active camera inference in this browser
            session.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredEvents.length === 0}
            className="sf-button sf-button--secondary"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onClearEvents}
            disabled={events.length === 0}
            className="sf-button sf-button--secondary"
          >
            <Trash2 size={14} />
            <span>Clear log</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="sf-panel p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#858A81]"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by camera, class, track ID, or timestamp..."
            className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-[10px] bg-[#F5F5F0] border border-[#DFE1D9] text-xs text-[#191B18] placeholder-[#858A81] focus:bg-white focus:border-[#E8B900]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            aria-label="Filter by camera source"
            value={cameraFilter}
            onChange={(e) => setCameraFilter(e.target.value)}
            className="min-h-[40px] px-3 py-2 rounded-[10px] bg-[#F5F5F0] border border-[#DFE1D9] text-xs text-[#191B18] focus:bg-white"
          >
            <option value="all">Source: All cameras</option>
            {cameraNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Filter by time range"
            className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#F0F1EB] border border-[#DFE1D9]"
          >
            {(
              [
                { key: 'all', label: 'All session' },
                { key: '5m', label: 'Last 5 min' },
                { key: '15m', label: 'Last 15 min' },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTimeRange(item.key)}
                className={`px-2.5 py-1.5 rounded-[7px] text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                  timeRange === item.key
                    ? 'bg-white text-[#191B18] font-semibold shadow-2xs'
                    : 'text-[#555B53] hover:text-[#191B18]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <span className="font-mono tabular-nums text-[#858A81] whitespace-nowrap pl-1">
            {filteredEvents.length} {filteredEvents.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>
      </div>

      {/* Audit Ledger: Desktop Table + Mobile Card Layout */}
      <div className="sf-panel overflow-hidden">
        {filteredEvents.length > 0 ? (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#EAECE5] bg-[#F5F5F0] text-[#555B53]">
                    <th className="py-3.5 px-5 font-semibold">Timestamp</th>
                    <th className="py-3.5 px-5 font-semibold">Source camera</th>
                    <th className="py-3.5 px-5 font-semibold">Type</th>
                    <th className="py-3.5 px-5 font-semibold">Detection</th>
                    <th className="py-3.5 px-5 font-semibold">Track ID</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECE5] text-[#191B18]">
                  {filteredEvents.map((evt) => (
                    <tr
                      key={evt.id}
                      className="hover:bg-[#F5F5F0]/70 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-mono tabular-nums text-[#555B53] whitespace-nowrap">
                        {evt.timestamp}
                      </td>
                      <td className="py-3.5 px-5 font-medium">{evt.cameraName}</td>
                      <td className="py-3.5 px-5 text-[#555B53]">Detection</td>
                      <td className="py-3.5 px-5 font-semibold text-[#24633C]">
                        {evt.className}
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums">#{evt.trackId}</td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-right font-semibold">
                        {Math.round(evt.confidence * 100)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-[#EAECE5]">
              {filteredEvents.map((evt) => (
                <div key={evt.id} className="p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#24633C]">
                      {evt.className} · Track #{evt.trackId}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#191B18]">
                      {Math.round(evt.confidence * 100)}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#555B53]">
                    <span className="truncate">{evt.cameraName}</span>
                    <span className="font-mono tabular-nums shrink-0">{evt.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-bold text-[#191B18]">
              No real detection events recorded in this session
            </p>
            <p className="text-xs text-[#555B53] max-w-md mx-auto leading-relaxed">
              Activity rows appear only when the local CV engine verifies a person on your
              live webcam or static demo frame. Multi-day persistence requires the optional
              FastAPI backend database.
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
    </div>
  );
}
