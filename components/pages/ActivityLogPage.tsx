'use client';

import React, { useMemo, useState } from 'react';
import { Download, Trash2, ArrowRight, ArrowUpDown, Activity } from 'lucide-react';
import {
  PageHeader,
  Panel,
  Button,
  SearchInput,
  FilterBar,
  SelectField,
  EmptyState,
  ConfirmDialog,
} from '../ui';
import type { ActivityEvent } from '../CameraStream';

export interface ActivityLogPageProps {
  events: ActivityEvent[];
  onClearEvents: () => void;
  onOpenLiveCameras: () => void;
}

type TimeRangeFilter = 'all' | '5m' | '15m';
type SortDirection = 'newest' | 'oldest';

export default function ActivityLogPage({
  events,
  onClearEvents,
  onOpenLiveCameras,
}: ActivityLogPageProps) {
  const [query, setQuery] = useState('');
  const [cameraFilter, setCameraFilter] = useState('all');
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>('all');
  const [sortDir, setSortDir] = useState<SortDirection>('newest');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const cameraNames = useMemo(
    () => Array.from(new Set(events.map((e) => e.cameraName))),
    [events]
  );

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    const maxAgeMs =
      timeRange === '5m' ? 5 * 60 * 1000 : timeRange === '15m' ? 15 * 60 * 1000 : null;

    const list = events.filter((evt) => {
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

    return sortDir === 'oldest' ? [...list].reverse() : list;
  }, [events, query, cameraFilter, timeRange, sortDir]);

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
    <div className="sf-section-stack">
      <PageHeader
        kicker="Intelligence / Session Ledger"
        title="Activity Log"
        description="Historical detection events captured when person count increases from zero during active inference in this browser session."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportCsv}
              disabled={filteredEvents.length === 0}
            >
              <Download size={14} />
              <span>Export CSV</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setConfirmClearOpen(true)}
              disabled={events.length === 0}
            >
              <Trash2 size={14} />
              <span>Clear log</span>
            </Button>
          </>
        }
      />

      <Panel className="p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by camera, class, track ID, or timestamp..."
          ariaLabel="Search activity log entries"
          className="flex-1 max-w-md"
        />

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <SelectField
            aria-label="Filter by camera source"
            value={cameraFilter}
            onChange={(e) => setCameraFilter(e.target.value)}
            className="w-auto min-w-[170px] text-xs"
          >
            <option value="all">Source: All cameras</option>
            {cameraNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </SelectField>

          <FilterBar
            ariaLabel="Filter by time range"
            value={timeRange}
            onChange={setTimeRange}
            options={[
              { key: 'all', label: 'All session' },
              { key: '5m', label: 'Last 5 min' },
              { key: '15m', label: 'Last 15 min' },
            ]}
          />

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSortDir((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
            className="min-h-[40px]"
          >
            <ArrowUpDown size={13} className="text-[#586258]" />
            <span>{sortDir === 'newest' ? 'Newest first' : 'Oldest first'}</span>
          </Button>

          <span className="font-mono tabular-nums text-[#788178] whitespace-nowrap pl-1">
            {filteredEvents.length} {filteredEvents.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>
      </Panel>

      <div className="sf-panel overflow-hidden">
        {filteredEvents.length > 0 ? (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#EAECE6] bg-[#F6F7F3] text-[#586258]">
                    <th className="py-3.5 px-5 font-semibold">Timestamp</th>
                    <th className="py-3.5 px-5 font-semibold">Source camera</th>
                    <th className="py-3.5 px-5 font-semibold">Event type</th>
                    <th className="py-3.5 px-5 font-semibold">Detection</th>
                    <th className="py-3.5 px-5 font-semibold">Track ID</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECE6] text-[#1D241E]">
                  {filteredEvents.map((evt) => (
                    <tr
                      key={evt.id}
                      className="hover:bg-[#F6F7F3] transition-colors"
                    >
                      <td className="py-3.5 px-5 font-mono tabular-nums text-[#586258] whitespace-nowrap">
                        {evt.timestamp}
                      </td>
                      <td className="py-3.5 px-5 font-medium">{evt.cameraName}</td>
                      <td className="py-3.5 px-5 text-[#586258]">Session entry</td>
                      <td className="py-3.5 px-5 font-semibold text-[#245736]">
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

            <div className="md:hidden divide-y divide-[#EAECE6]">
              {filteredEvents.map((evt) => (
                <div key={evt.id} className="p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#245736]">
                      {evt.className} · Track #{evt.trackId}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#1D241E]">
                      {Math.round(evt.confidence * 100)}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#586258]">
                    <span className="truncate">{evt.cameraName}</span>
                    <span className="font-mono tabular-nums shrink-0">{evt.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <EmptyState
            icon={<Activity size={18} />}
            title={
              events.length === 0
                ? 'No real detection events recorded in this session'
                : 'No activity rows match your current filters'
            }
            description={
              events.length === 0
                ? 'Activity rows appear only when the local CV engine verifies a person on your live webcam or static demo frame. Multi-day persistence requires the optional FastAPI backend database.'
                : 'Adjust your search query, camera filter, or time window to see logged events.'
            }
            action={
              events.length === 0 ? (
                <Button variant="primary" onClick={onOpenLiveCameras}>
                  <span>Open live cameras</span>
                  <ArrowRight size={14} />
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery('');
                    setCameraFilter('all');
                    setTimeRange('all');
                  }}
                >
                  Reset filters
                </Button>
              )
            }
          />
        )}
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear session activity log?"
        description="This removes all detection history recorded in the current browser session. Current visible tracks in Live Cameras are not affected."
        confirmLabel="Clear log"
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          onClearEvents();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}
