'use client';

import React, { useMemo, useState } from 'react';
import {
  Camera,
  ArrowUpRight,
  Radio,
  Image as ImageIcon,
  LayoutGrid,
  List,
} from 'lucide-react';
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

type FleetFilter = 'all' | 'hardware_webcam' | 'demo_image' | 'rtsp_pending';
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
      {/* Editorial Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#858A81] tracking-[0.04em]">
            Monitoring / Channel Wall
          </div>
          <h1 className="text-[30px] sm:text-[36px] font-extrabold tracking-[-0.03em] text-[#191B18] leading-[1.08]">
            Fleet Grid
          </h1>
          <p className="text-sm text-[#555B53]">
            Configured video channels, truthful connection state, and source capabilities.
          </p>
        </div>

        {/* Filter & View Density Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filter camera sources"
            className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#F0F1EB] border border-[#DFE1D9]"
          >
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'hardware_webcam', label: 'Hardware' },
                { key: 'demo_image', label: 'Static demo' },
                { key: 'rtsp_pending', label: 'RTSP pending' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3 py-1.5 rounded-[7px] text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                  filter === tab.key
                    ? 'bg-white text-[#191B18] font-semibold shadow-2xs'
                    : 'text-[#555B53] hover:text-[#191B18]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Grid view density"
            className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#F0F1EB] border border-[#DFE1D9]"
          >
            <button
              type="button"
              onClick={() => setDensity('comfortable')}
              aria-pressed={density === 'comfortable'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] text-xs font-medium transition-all cursor-pointer ${
                density === 'comfortable'
                  ? 'bg-white text-[#191B18] font-semibold shadow-2xs'
                  : 'text-[#555B53] hover:text-[#191B18]'
              }`}
            >
              <LayoutGrid size={13} />
              <span>Comfortable</span>
            </button>
            <button
              type="button"
              onClick={() => setDensity('compact')}
              aria-pressed={density === 'compact'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] text-xs font-medium transition-all cursor-pointer ${
                density === 'compact'
                  ? 'bg-white text-[#191B18] font-semibold shadow-2xs'
                  : 'text-[#555B53] hover:text-[#191B18]'
              }`}
            >
              <List size={13} />
              <span>Compact</span>
            </button>
          </div>
        </div>
      </div>

      {/* Honest Scope Notice */}
      <div className="px-4 py-3.5 rounded-[12px] bg-[#FFF4C7]/55 border border-[#E8B900]/45 text-xs text-[#555B53] leading-relaxed">
        <strong className="font-semibold text-[#191B18]">Browser-local session scope:</strong>{' '}
        Only the active hardware camera or static demo frame runs inference in this tab.
        Live thumbnails are never fabricated for disconnected channels; simultaneous RTSP wall
        decoding requires the optional FastAPI backend gateway.
      </div>

      {/* Camera Channel Grid */}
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

            const statusText = isWebcam
              ? webcamStatus === 'connected'
                ? 'Connected'
                : webcamStatus === 'requesting'
                ? 'Connecting'
                : webcamStatus === 'denied'
                ? 'Permission required'
                : webcamStatus === 'unavailable' || webcamStatus === 'error'
                ? 'Unavailable'
                : 'Standby'
              : isDemo
              ? 'Static demo'
              : 'Backend required';

            const statusColor = isWebcam
              ? webcamStatus === 'connected'
                ? 'text-[#24633C]'
                : webcamStatus === 'denied' || webcamStatus === 'error'
                ? 'text-[#9B2242]'
                : 'text-[#555B53]'
              : isDemo
              ? 'text-[#2B527A]'
              : 'text-[#705500]';

            const resolution =
              isLive && webcamResolution ? webcamResolution : cam.resolution;

            return (
              <article
                key={cam.id}
                className={`sf-panel overflow-hidden flex flex-col justify-between transition-all ${
                  isSelected ? 'border-[#E8B900] bg-[#FFF4C7]/20' : ''
                }`}
              >
                {/* Honest Visual Preview Header (Comfortable Mode Only — Static Demo Uses Local File, Disconnected Uses Architectural Standby) */}
                {density === 'comfortable' && (
                  <div className="relative h-36 bg-[#171A17] border-b border-[#EAECE5] overflow-hidden flex items-center justify-center">
                    {isDemo ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cam.feed_url}
                          alt="Static demo test image preview"
                          className="w-full h-full object-cover opacity-90"
                        />
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-[6px] bg-[#171A17]/85 text-[10px] font-mono font-semibold text-[#93C5FD]">
                          STATIC DEMO
                        </span>
                      </>
                    ) : (
                      <div className="w-full h-full camera-standby-grid flex flex-col items-center justify-center gap-2 text-center px-4">
                        <div className="w-9 h-9 rounded-full bg-white/8 border border-white/15 flex items-center justify-center text-white/75">
                          {isWebcam ? <Camera size={16} /> : <Radio size={16} />}
                        </div>
                        <span className="text-[11px] font-mono text-white/70">
                          {isLive
                            ? 'Live stream active in viewport'
                            : isWebcam
                            ? 'Hardware camera standby'
                            : 'RTSP gateway required'}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className={density === 'comfortable' ? 'p-5 space-y-4' : 'p-4 space-y-3'}>
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-[#191B18] truncate">
                        {cam.name}
                      </h2>
                      <p className="text-xs text-[#555B53] mt-0.5 truncate">{cam.location}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold shrink-0 whitespace-nowrap ${statusColor}`}
                    >
                      {isLive && (
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full bg-[#42845A]"
                        />
                      )}
                      {statusText}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-[#EAECE5]">
                    <div>
                      <div className="text-[10px] text-[#858A81]">Resolution</div>
                      <div className="font-mono tabular-nums text-[#191B18] mt-0.5">
                        {resolution}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-[#858A81]">Last frame</div>
                      <div className="font-mono tabular-nums text-[#555B53] mt-0.5">
                        {isSelected && lastFrameTime
                          ? lastFrameTime
                          : isDemo
                          ? 'On-demand'
                          : 'No frame'}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[#EAECE5] flex items-center justify-between gap-3 text-xs">
                    <span className="font-mono tabular-nums text-[#555B53]">
                      {isSelected && hasValidInference
                        ? `${activeTracks} ${activeTracks === 1 ? 'track' : 'tracks'}${
                            isLive && liveFps !== null ? ` · ${liveFps} FPS` : ''
                          }`
                        : isWebcam
                        ? 'Not streaming'
                        : isDemo
                        ? 'Static sample'
                        : '0 FPS'}
                    </span>

                    <button
                      type="button"
                      onClick={() => onInspectCamera(cam.id)}
                      className="inline-flex items-center gap-1 font-semibold text-[#191B18] hover:text-[#705500] transition-colors whitespace-nowrap cursor-pointer"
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
        <div className="sf-panel p-12 text-center space-y-2">
          <div className="w-10 h-10 rounded-full bg-[#F0F1EB] mx-auto flex items-center justify-center text-[#858A81]">
            <ImageIcon size={18} />
          </div>
          <p className="text-sm font-semibold text-[#191B18]">
            No camera sources match this filter.
          </p>
          <p className="text-xs text-[#555B53]">
            Register an RTSP endpoint in Live Cameras or switch back to All sources.
          </p>
        </div>
      )}
    </div>
  );
}
