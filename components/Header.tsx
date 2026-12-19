'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Menu,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  VideoOff,
  ChevronDown,
  Cpu,
  Settings,
  Compass,
  Camera,
  Check,
  ArrowUpRight,
} from 'lucide-react';
import { BRAND } from '../config/brand';
import type { CVEngineStatus } from '../utils/cvEngine';
import type { BackendHealth } from '../lib/api/health';
import type { WorkspaceTabId } from './Sidebar';

const TAB_LABELS: Record<WorkspaceTabId, string> = {
  overview: 'Platform Overview',
  cameras: 'Live Cameras',
  fleet: 'Fleet Grid',
  activity: 'Activity Log',
  analytics: 'CV Analytics',
  alerts: 'Zones & Alerts',
  settings: 'System Settings',
  'edge-engine': 'Edge Engine',
};

interface HeaderProps {
  currentTab?: WorkspaceTabId;
  activeCameraCount: number;
  totalCameraCount: number;
  totalTracks: number;
  hasValidInference: boolean;
  isStaticDemoActive?: boolean;
  liveLatencyMs?: number;
  engineStatus: CVEngineStatus;
  engineLabel: string;
  apiHealth?: BackendHealth | null;
  onSelectTab?: (tab: WorkspaceTabId) => void;
  onSelectOverview?: () => void;
  onToggleMobileMenu?: () => void;
}

export function SightforgeMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="64" height="64" rx="14" fill="#D2FF00" />
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="12.5"
        stroke="#282C20"
        strokeOpacity="0.22"
        strokeWidth="3"
      />
      <path
        d="M15 24V17C15 15.8954 15.8954 15 17 15H24M40 15H47C48.1046 15 49 15.8954 49 17V24M49 40V47C49 48.1046 48.1046 49 47 49H40M24 49H17C15.8954 49 15 48.1046 15 47V40"
        stroke="#282C20"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="25" y="25" width="14" height="14" rx="3" fill="#282C20" />
      <circle cx="32" cy="32" r="3" fill="#D2FF00" />
    </svg>
  );
}

export default function Header({
  currentTab = 'cameras',
  activeCameraCount,
  totalCameraCount,
  totalTracks,
  hasValidInference,
  isStaticDemoActive = false,
  liveLatencyMs = 0,
  engineStatus,
  engineLabel,
  apiHealth,
  onSelectTab,
  onSelectOverview,
  onToggleMobileMenu,
}: HeaderProps) {
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const workspaceMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (workspaceMenuRef.current && !workspaceMenuRef.current.contains(target)) {
        setWorkspaceOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setWorkspaceOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const navigateTo = (tab: WorkspaceTabId) => {
    setWorkspaceOpen(false);
    setProfileOpen(false);
    if (onSelectTab) {
      onSelectTab(tab);
    } else if (tab === 'overview' && onSelectOverview) {
      onSelectOverview();
    }
  };

  const engineReadout = (() => {
    switch (engineStatus) {
      case 'READY':
        return {
          text: 'Model ready',
          subtext: engineLabel,
          textColor: 'text-[#D2FF00]',
          icon: <CheckCircle2 size={14} className="text-[#D2FF00] shrink-0" />,
        };
      case 'INITIALIZING':
        return {
          text: 'Loading model',
          subtext: 'COCO-SSD Lite',
          textColor: 'text-[#ECD06F]',
          icon: <Loader2 size={14} className="text-[#ECD06F] animate-spin shrink-0" />,
        };
      case 'CAMERA_BLOCKED':
        return {
          text: 'Camera standby',
          subtext: 'Browser local',
          textColor: 'text-[#DDE1D2]',
          icon: <VideoOff size={14} className="text-[#B4B8A5] shrink-0" />,
        };
      case 'INFERENCE_ERROR':
        return {
          text: 'Inference error',
          subtext: 'Inspect engine',
          textColor: 'text-[#FF9B82]',
          icon: <AlertTriangle size={14} className="text-[#DF6C4F] shrink-0" />,
        };
      case 'MODEL_UNAVAILABLE':
      default:
        return {
          text: 'Model unavailable',
          subtext: 'Retry required',
          textColor: 'text-[#FF9B82]',
          icon: <AlertTriangle size={14} className="text-[#DF6C4F] shrink-0" />,
        };
    }
  })();

  const runtimeModeLabel =
    apiHealth?.mode === 'remote-backend' && apiHealth.status === 'online'
      ? 'Hybrid Edge + API'
      : 'Browser Local Edge';

  const streamLabel =
    activeCameraCount > 0
      ? `${activeCameraCount} of ${totalCameraCount} live`
      : isStaticDemoActive
      ? 'Static demo frame'
      : 'No camera connected';

  const activePageLabel = TAB_LABELS[currentTab] || 'Live Cameras';

  return (
    <header className="sticky top-0 z-30 h-[64px] lg:h-[72px] bg-[#282C20]/95 backdrop-blur-xs border-b border-[rgba(244,244,237,0.12)] px-3 sm:px-6 lg:px-8 flex items-center select-none">
      <div className="w-full flex items-center justify-between gap-3 sm:gap-5">
        {/* Zone 1: Navigation Trigger + Brand Lockup + Workspace Context */}
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          {onToggleMobileMenu && (
            <button
              type="button"
              onClick={onToggleMobileMenu}
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-1 flex items-center justify-center rounded-[7.2px] text-[#DDE1D2] hover:text-[#F4F4ED] hover:bg-[#323728] transition-colors cursor-pointer shrink-0"
              aria-label="Open workspace navigation drawer"
            >
              <Menu size={20} />
            </button>
          )}

          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className="flex items-center gap-3 text-left group cursor-pointer rounded-[7.2px] pr-1 min-h-[40px] focus-visible:outline-2"
            title="Open SIGHTFORGE Platform Overview"
          >
            <SightforgeMark size={34} />
            <div className="min-w-0">
              <div className="font-bold text-[15px] tracking-[-0.03em] text-[#F4F4ED] whitespace-nowrap leading-none">
                {BRAND.name}
              </div>
              <div className="hidden sm:block text-[11px] font-medium text-[#B4B8A5] leading-none mt-1.5 whitespace-nowrap">
                <span className="lg:hidden">{activePageLabel}</span>
                <span className="hidden lg:inline">Computer Vision Workspace</span>
              </div>
            </div>
          </button>

          <span
            aria-hidden="true"
            className="hidden lg:inline-block h-6 w-px bg-[rgba(244,244,237,0.14)] shrink-0"
          />

          <div ref={workspaceMenuRef} className="relative hidden lg:block">
            <button
              type="button"
              onClick={() => {
                setWorkspaceOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-expanded={workspaceOpen}
              aria-controls="sf-workspace-menu"
              aria-haspopup="menu"
              className="flex items-center gap-2.5 min-h-[40px] px-3 py-1.5 rounded-[7.2px] hover:bg-[#323728] transition-colors text-left cursor-pointer"
            >
              <div className="leading-tight">
                <div className="text-[12px] font-semibold text-[#F4F4ED] whitespace-nowrap">
                  Edge Station 01
                </div>
                <div className="text-[11px] text-[#B4B8A5] whitespace-nowrap">
                  {runtimeModeLabel}
                </div>
              </div>
              <ChevronDown
                size={14}
                className={`text-[#B4B8A5] transition-transform duration-150 shrink-0 ${
                  workspaceOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {workspaceOpen && (
              <div
                id="sf-workspace-menu"
                role="menu"
                className="absolute left-0 mt-2 w-64 rounded-[9.87px] bg-[#323728] border border-[rgba(244,244,237,0.2)] p-2 z-50"
              >
                <div className="px-2.5 py-2 border-b border-[rgba(244,244,237,0.12)]">
                  <div className="text-[11px] font-medium text-[#B4B8A5]">Active workspace</div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <div>
                      <div className="text-xs font-semibold text-[#F4F4ED]">
                        Edge Station 01
                      </div>
                      <div className="text-[11px] text-[#DDE1D2]">{runtimeModeLabel}</div>
                    </div>
                    <Check size={14} className="text-[#D2FF00] shrink-0" />
                  </div>
                </div>

                <div className="pt-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('cameras')}
                    className="w-full flex items-center gap-2.5 min-h-[38px] px-2.5 py-2 rounded-[7.2px] text-xs font-medium text-[#F4F4ED] hover:bg-[#3A402E] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Camera size={14} className="text-[#B4B8A5] shrink-0" />
                    <span>Live Cameras</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('edge-engine')}
                    className="w-full flex items-center gap-2.5 min-h-[38px] px-2.5 py-2 rounded-[7.2px] text-xs font-medium text-[#F4F4ED] hover:bg-[#3A402E] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Cpu size={14} className="text-[#B4B8A5] shrink-0" />
                    <span>Edge Engine Diagnostics</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('settings')}
                    className="w-full flex items-center gap-2.5 min-h-[38px] px-2.5 py-2 rounded-[7.2px] text-xs font-medium text-[#F4F4ED] hover:bg-[#3A402E] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Settings size={14} className="text-[#B4B8A5] shrink-0" />
                    <span>Workspace Configuration</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Zone 2 & 3: Honest Runtime Telemetry + Engine Trigger + Quick Jump + Operator */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <div className="hidden md:flex items-center gap-4 lg:gap-5">
            <div className="flex flex-col items-end leading-none">
              <span className="text-[10px] font-medium text-[#B4B8A5] whitespace-nowrap">
                Stream status
              </span>
              <span className="text-[12px] font-semibold text-[#F4F4ED] mt-1 flex items-center gap-1.5 whitespace-nowrap">
                {activeCameraCount > 0 && (
                  <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#D2FF00]" />
                )}
                {streamLabel}
              </span>
            </div>

            {hasValidInference && (
              <>
                <span
                  aria-hidden="true"
                  className="h-6 w-px bg-[rgba(244,244,237,0.12)]"
                />
                <div className="flex flex-col items-end leading-none">
                  <span className="text-[10px] font-medium text-[#B4B8A5] whitespace-nowrap">
                    Visible tracks
                  </span>
                  <span className="sf-kpi text-[13px] text-[#D2FF00] mt-1 whitespace-nowrap">
                    {totalTracks}
                  </span>
                </div>
              </>
            )}

            {hasValidInference && liveLatencyMs > 0 && (
              <>
                <span
                  aria-hidden="true"
                  className="hidden xl:inline-block h-6 w-px bg-[rgba(244,244,237,0.12)]"
                />
                <div className="hidden xl:flex flex-col items-end leading-none">
                  <span className="text-[10px] font-medium text-[#B4B8A5] whitespace-nowrap">
                    Inference time
                  </span>
                  <span className="sf-kpi text-[13px] text-[#ECD06F] mt-1 whitespace-nowrap">
                    {liveLatencyMs} ms
                  </span>
                </div>
              </>
            )}
          </div>

          <span
            aria-hidden="true"
            className="hidden md:inline-block h-6 w-px bg-[rgba(244,244,237,0.14)]"
          />

          {/* Global System Health Trigger -> Edge Engine */}
          <button
            type="button"
            onClick={() => navigateTo('edge-engine')}
            title={`CV Engine State: ${engineStatus}. Open Edge Engine diagnostics.`}
            className="flex items-center gap-2 min-h-[40px] px-2.5 py-1.5 rounded-[7.2px] hover:bg-[#323728] transition-colors cursor-pointer text-left shrink-0"
          >
            {engineReadout.icon}
            <div className="hidden sm:block leading-none">
              <div className={`text-[12px] font-semibold whitespace-nowrap ${engineReadout.textColor}`}>
                {engineReadout.text}
              </div>
              <div className="text-[10px] text-[#B4B8A5] mt-1 whitespace-nowrap">
                {engineReadout.subtext}
              </div>
            </div>
          </button>

          {currentTab !== 'cameras' && (
            <button
              type="button"
              onClick={() => navigateTo('cameras')}
              className="hidden sm:inline-flex sf-button sf-button--primary min-h-[36px] px-3.5 py-1.5 text-xs"
            >
              <span>Live Cameras</span>
              <ArrowUpRight size={13} />
            </button>
          )}

          {/* Operator Profile Popover */}
          <div ref={profileMenuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setWorkspaceOpen(false);
              }}
              aria-expanded={profileOpen}
              aria-controls="sf-operator-menu"
              aria-haspopup="menu"
              aria-label="Operator profile and quick navigation"
              className="flex items-center gap-2.5 min-h-[40px] p-1 sm:pr-2 rounded-[7.2px] hover:bg-[#323728] transition-colors cursor-pointer"
            >
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-[7.2px] bg-[#DF6C4F]/20 border border-[#DF6C4F]/55 flex items-center justify-center font-bold text-xs text-[#ECD06F] shrink-0"
              >
                OP
              </div>
              <div className="hidden xl:block text-left leading-none">
                <div className="text-[12px] font-semibold text-[#F4F4ED] whitespace-nowrap">
                  Vision Operator
                </div>
                <div className="text-[10px] text-[#B4B8A5] mt-1 whitespace-nowrap">
                  Local Session
                </div>
              </div>
              <ChevronDown
                size={13}
                className={`hidden sm:block text-[#B4B8A5] transition-transform duration-150 shrink-0 ${
                  profileOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {profileOpen && (
              <div
                id="sf-operator-menu"
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-[9.87px] bg-[#323728] border border-[rgba(244,244,237,0.2)] p-2 z-50"
              >
                <div className="px-2.5 py-2 border-b border-[rgba(244,244,237,0.12)]">
                  <div className="text-xs font-semibold text-[#F4F4ED]">Vision Operator</div>
                  <div className="text-[11px] text-[#B4B8A5] mt-0.5">
                    Browser-local CV session · No cloud keys
                  </div>
                </div>

                <div className="pt-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('overview')}
                    className="w-full flex items-center gap-2.5 min-h-[38px] px-2.5 py-2 rounded-[7.2px] text-xs font-medium text-[#F4F4ED] hover:bg-[#3A402E] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Compass size={14} className="text-[#B4B8A5] shrink-0" />
                    <span>Platform Overview</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('edge-engine')}
                    className="w-full flex items-center gap-2.5 min-h-[38px] px-2.5 py-2 rounded-[7.2px] text-xs font-medium text-[#F4F4ED] hover:bg-[#3A402E] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Cpu size={14} className="text-[#B4B8A5] shrink-0" />
                    <span>Edge Engine Status</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('settings')}
                    className="w-full flex items-center gap-2.5 min-h-[38px] px-2.5 py-2 rounded-[7.2px] text-xs font-medium text-[#F4F4ED] hover:bg-[#3A402E] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Settings size={14} className="text-[#B4B8A5] shrink-0" />
                    <span>System Settings</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
