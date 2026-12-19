'use client';

import React, { useMemo, useState } from 'react';
import {
  Camera,
  ArrowUpRight,
  Image as ImageIcon,
  LayoutGrid,
  List,
} from 'lucide-react';
import { PageHeader, FilterBar, StatusBadge, EmptyState, type StatusTone } from '../ui';
import type { CameraData } from '../CameraStream';
import type { CameraStatus } from '../../hooks/useCamera';

export interface FleetGridPageProps {
  cameras: CameraData[];
  selectedCameraId: string;
  webcamStatus: CameraStatus;
  webcamResolution: string | null;
  liveFps: number | null;
  lastFrameTime: string | null;
  activeTracks: number;
  hasValidInference: boolean;
  onInspectCamera: (cameraId: string) => void;
}

type FleetFilter = 'all' | 'hardware_webcam' | 'demo_image';
type ViewDensity = 'comfortable' | 'compact';

export default function FleetGridPage({
  cameras,
  selectedCameraId,
  webcamStatus,
  webcamResolution,
  liveFps,
  lastFrameTime,
  activeTracks,
  hasValidInference,
  onInspectCamera,
}: FleetGridPageProps) {
  const [filter, setFilter] = useState<FleetFilter>('all');
  const [density, setDensity] = useState<ViewDensity>('comfortable');

  const filtered = useMemo(() => {
    if (filter === 'all') return cameras;
    return cameras.filter((cam) => cam.source_type === filter);
  }, [cameras, filter]);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Monitoring / Channel Wall"
        title="Fleet Grid"
        description="Configured local video sources, connection state, and source capabilities."
        actions={
          <>
            <FilterBar
              ariaLabel="Filter camera sources"
              value={filter}
              onChange={setFilter}
              options={[
                { key: 'all', label: 'All sources' },
                { key: 'hardware_webcam', label: 'Hardware' },
                { key: 'demo_image', label: 'Static demo' },
              ]}
            />
            <FilterBar
              ariaLabel="Grid view density"
              value={density}
              onChange={setDensity}
              options={[
                { key: 'comfortable', label: 'Comfortable', icon: <LayoutGrid size={13} /> },
                { key: 'compact', label: 'Compact', icon: <List size={13} /> },
              ]}
            />
          </>
        }
      />

      <div className="px-4 py-3.5 rounded-[9.87px] bg-[#ECD06F]/12 border border-[#ECD06F]/35 text-xs text-[#DDE1D2] leading-relaxed">
        <strong className="font-semibold text-[#ECD06F]">Browser-local session scope:</strong>{' '}
        Only the active hardware camera or static demo frame runs inference in this tab. Live
        thumbnails are never fabricated for disconnected cameras, and multi-channel RTSP wall
        decoding requires the optional FastAPI backend gateway.
      </div>

      {filtered.length > 0 ? (
        <div
          className={
            density === 'comfortable'
              ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5'
              : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5'
          }
        >
          {filtered.map((cam) => {
            const isWebcam = cam.source_type === 'hardware_webcam';
            const isDemo = cam.source_type === 'demo_image';
            const isSelected = cam.id === selectedCameraId;
            const isLive = isWebcam && webcamStatus === 'connected';

            const statusLabel = isWebcam
              ? webcamStatus === 'connected'
                ? 'Connected'
                : webcamStatus === 'requesting'
                ? 'Connecting'
                : webcamStatus === 'denied'
                ? 'Permission denied'
                : webcamStatus === 'unavailable' || webcamStatus === 'error'
                ? 'Unavailable'
                : 'Standby'
              : 'Static demo';

            const statusTone: StatusTone = isWebcam
              ? webcamStatus === 'connected'
                ? 'live'
                : webcamStatus === 'requesting'
                ? 'warning'
                : webcamStatus === 'denied' ||
                  webcamStatus === 'unavailable' ||
                  webcamStatus === 'error'
                ? 'danger'
                : 'standby'
              : 'info';

            const resolution =
              isLive && webcamResolution ? webcamResolution : cam.resolution;

            return (
              <article
                key={cam.id}
                className={`sf-panel sf-panel--interactive overflow-hidden flex flex-col justify-between transition-colors ${
                  isSelected ? 'border-[#D2FF00]' : ''
                }`}
              >
                {density === 'comfortable' && (
                  <div className="relative h-36 bg-[#1C1F16] border-b border-[rgba(244,244,237,0.12)] overflow-hidden flex items-center justify-center">
                    {isDemo ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cam.feed_url}
                          alt="Static demo test image preview"
                          className="w-full h-full object-cover opacity-90"
                        />
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-[7.2px] bg-[#282C20]/90 border border-[rgba(244,244,237,0.18)] text-[10px] font-mono font-semibold text-[#ECD06F]">
                          DEMO IMAGE · Static
                        </span>
                      </>
                    ) : (
                      <div className="w-full h-full sf-camera-empty flex flex-col items-center justify-center gap-2 text-center px-4">
                        <div className="w-9 h-9 rounded-[7.2px] bg-[#323728] border border-[rgba(244,244,237,0.18)] flex items-center justify-center text-[#D2FF00]">
                          <Camera size={16} />
                        </div>
                        <span className="text-[11px] font-mono text-[#DDE1D2]">
                          {isLive
                            ? 'Live stream active in Live Cameras'
                            : 'Hardware camera standby'}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className={density === 'comfortable' ? 'p-5 space-y-4' : 'p-4 space-y-3'}>
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-[#F4F4ED] truncate">
                        {cam.name}
                      </h2>
                      <p className="text-xs text-[#B4B8A5] mt-0.5 truncate">{cam.location}</p>
                    </div>
                    <StatusBadge label={statusLabel} tone={statusTone} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-[rgba(244,244,237,0.1)]">
                    <div>
                      <div className="text-[10px] text-[#B4B8A5]">Resolution</div>
                      <div className="font-mono tabular-nums text-[#F4F4ED] mt-0.5">
                        {resolution}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-[#B4B8A5]">Feed state</div>
                      <div className="font-mono tabular-nums text-[#DDE1D2] mt-0.5">
                        {isSelected && lastFrameTime
                          ? lastFrameTime
                          : isDemo
                          ? 'On-demand'
                          : 'Not streaming'}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[rgba(244,244,237,0.1)] flex items-center justify-between gap-3 text-xs">
                    <span className="font-mono tabular-nums text-[#DDE1D2]">
                      {isSelected && hasValidInference
                        ? `${activeTracks} ${activeTracks === 1 ? 'track' : 'tracks'}${
                            isLive && liveFps !== null ? ` · ${liveFps} FPS` : ''
                          }`
                        : isWebcam
                        ? 'Standby'
                        : 'Static sample'}
                    </span>

                    <button
                      type="button"
                      onClick={() => onInspectCamera(cam.id)}
                      className="inline-flex items-center gap-1 min-h-[34px] px-2.5 -mr-1 rounded-[7.2px] font-semibold text-[#D2FF00] hover:text-[#282C20] hover:bg-[#D2FF00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{isSelected ? 'Open active' : 'Select'}</span>
                      <ArrowUpRight size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="sf-panel">
          <EmptyState
            icon={<ImageIcon size={18} />}
            title="No camera sources match this filter"
            description="Switch back to All sources to view your local hardware camera and static demo frame."
          />
        </div>
      )}
    </div>
  );
}
