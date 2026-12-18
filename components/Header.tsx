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
      <rect width="64" height="64" rx="16" fill="#E7B900" />
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="14.5"
        stroke="#1D241E"
        strokeOpacity="0.1"
        strokeWidth="3"
      />
      <path
        d="M15 24V17C15 15.8954 15.8954 15 17 15H24M40 15H47C48.1046 15 49 15.8954 49 17V24M49 40V47C49 48.1046 48.1046 49 47 49H40M24 49H17C15.8954 49 15 48.1046 15 47V40"
        stroke="#211D0C"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="25" y="25" width="14" height="14" rx="3" fill="#211D0C" />
      <circle cx="32" cy="32" r="3" fill="#E7B900" />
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
          textColor: 'text-[#245736]',
          icon: <CheckCircle2 size={14} className="text-[#397B50] shrink-0" />,
        };
      case 'INITIALIZING':
        return {
          text: 'Loading model',
          subtext: 'COCO-SSD Lite',
          textColor: 'text-[#A66E12]',
          icon: <Loader2 size={14} className="text-[#E7B900] animate-spin shrink-0" />,
        };
      case 'CAMERA_BLOCKED':
        return {
          text: 'Camera standby',
          subtext: 'Browser local',
          textColor: 'text-[#586258]',
          icon: <VideoOff size={14} className="text-[#788178] shrink-0" />,
        };
      case 'INFERENCE_ERROR':
        return {
          text: 'Inference error',
          subtext: 'Inspect engine',
          textColor: 'text-[#B94747]',
          icon: <AlertTriangle size={14} className="text-[#B94747] shrink-0" />,
        };
      case 'MODEL_UNAVAILABLE':
      default:
        return {
          text: 'Model unavailable',
          subtext: 'Retry required',
          textColor: 'text-[#B94747]',
          icon: <AlertTriangle size={14} className="text-[#B94747] shrink-0" />,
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
    <header className="sticky top-0 z-30 h-[64px] lg:h-[72px] bg-white/95 backdrop-blur-xs border-b border-[#DCE1D9] px-3 sm:px-6 lg:px-8 flex items-center select-none">
      <div className="w-full flex items-center justify-between gap-3 sm:gap-5">
        {/* Zone 1: Navigation Trigger + Brand Lockup + Workspace Context */}
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          {onToggleMobileMenu && (
            <button
              type="button"
              onClick={onToggleMobileMenu}
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-1 flex items-center justify-center rounded-[10px] text-[#586258] hover:text-[#1D241E] hover:bg-[#F0F2ED] transition-colors cursor-pointer shrink-0"
              aria-label="Open workspace navigation drawer"
            >
              <Menu size={20} />
            </button>
          )}

          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className="flex items-center gap-3 text-left group cursor-pointer rounded-[10px] pr-1 min-h-[40px] focus-visible:outline-2"
            title="Open SIGHTFORGE Platform Overview"
          >
            <SightforgeMark size={34} />
            <div className="min-w-0">
              <div className="font-extrabold text-[15px] tracking-[-0.02em] text-[#1D241E] whitespace-nowrap leading-none">
                {BRAND.name}
              </div>
              <div className="hidden sm:block text-[11px] font-medium text-[#586258] leading-none mt-1.5 whitespace-nowrap">
                <span className="lg:hidden">{activePageLabel}</span>
                <span className="hidden lg:inline">Computer Vision Workspace</span>
              </div>
            </div>
          </button>

          <span
            aria-hidden="true"
            className="hidden lg:inline-block h-6 w-px bg-[#DCE1D9] shrink-0"
          />

          <div ref={workspaceMenuRef} className="relative hidden lg:block">
            <button
              type="button"
              onClick={() => {
                setWorkspaceOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-expanded={workspaceOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2.5 min-h-[40px] px-3 py-1.5 rounded-[10px] hover:bg-[#F0F2ED] transition-colors text-left cursor-pointer"
            >
              <div className="leading-tight">
                <div className="text-[12px] font-semibold text-[#1D241E] whitespace-nowrap">
                  Edge Station 01
                </div>
                <div className="text-[11px] text-[#788178] whitespace-nowrap">
                  {runtimeModeLabel}
                </div>
              </div>
              <ChevronDown
                size={14}
                className={`text-[#788178] transition-transform duration-150 ${
                  workspaceOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {workspaceOpen && (
              <div
                role="menu"
                className="absolute left-0 mt-2 w-64 rounded-[14px] bg-white border border-[#DCE1D9] shadow-lg p-2 z-50"
              >
                <div className="px-2.5 py-2 border-b border-[#EAECE6]">
                  <div className="text-[11px] font-medium text-[#788178]">Active workspace</div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <div>
                      <div className="text-xs font-semibold text-[#1D241E]">
                        Edge Station 01
                      </div>
                      <div className="text-[11px] text-[#586258]">{runtimeModeLabel}</div>
                    </div>
                    <Check size={14} className="text-[#397B50] shrink-0" />
                  </div>
                </div>

                <div className="pt-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('cameras')}
                    className="w-full flex items-center gap-2.5 min-h-[38px] px-2.5 py-2 rounded-[8px] text-xs font-medium text-[#1D241E] hover:bg-[#F6F7F3] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Camera size={14} className="text-[#586258] shrink-0" />
                    <span>Live Cameras</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('edge-engine')}
                    className="w-full flex items-center gap-2.5 min-h-[38px] px-2.5 py-2 rounded-[8px] text-xs font-medium text-[#1D241E] hover:bg-[#F6F7F3] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Cpu size={14} className="text-[#586258] shrink-0" />
                    <span>Edge Engine Diagnostics</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('settings')}
                    className="w-full flex items-center gap-2.5 min-h-[38px] px-2.5 py-2 rounded-[8px] text-xs font-medium text-[#1D241E] hover:bg-[#F6F7F3] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Settings size={14} className="text-[#586258] shrink-0" />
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
              <span className="text-[10px] font-medium text-[#788178] whitespace-nowrap">
                Stream status
              </span>
              <span className="text-[12px] font-semibold text-[#1D241E] mt-1 flex items-center gap-1.5 whitespace-nowrap">
                {activeCameraCount > 0 && (
                  <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#397B50]" />
                )}
                {streamLabel}
              </span>
            </div>

            {hasValidInference && (
              <>
                <span aria-hidden="true" className="h-6 w-px bg-[#EAECE6]" />
                <div className="flex flex-col items-end leading-none">
                  <span className="text-[10px] font-medium text-[#788178] whitespace-nowrap">
                    Visible tracks
                  </span>
                  <span className="sf-kpi text-[13px] text-[#245736] mt-1 whitespace-nowrap">
                    {totalTracks}
                  </span>
                </div>
              </>
            )}

            {hasValidInference && liveLatencyMs > 0 && (
              <>
                <span aria-hidden="true" className="hidden xl:inline-block h-6 w-px bg-[#EAECE6]" />
                <div className="hidden xl:flex flex-col items-end leading-none">
                  <span className="text-[10px] font-medium text-[#788178] whitespace-nowrap">
                    Inference time
                  </span>
                  <span className="sf-kpi text-[13px] text-[#2A4E73] mt-1 whitespace-nowrap">
                    {liveLatencyMs} ms
                  </span>
                </div>
              </>
            )}
          </div>

          <span aria-hidden="true" className="hidden md:inline-block h-6 w-px bg-[#DCE1D9]" />

          {/* Global System Health Trigger -> Edge Engine */}
          <button
            type="button"
            onClick={() => navigateTo('edge-engine')}
            title={`CV Engine State: ${engineStatus}. Open Edge Engine diagnostics.`}
            className="flex items-center gap-2 min-h-[40px] px-2.5 py-1.5 rounded-[10px] hover:bg-[#F0F2ED] transition-colors cursor-pointer text-left shrink-0"
          >
            {engineReadout.icon}
            <div className="hidden sm:block leading-none">
              <div className={`text-[12px] font-semibold whitespace-nowrap ${engineReadout.textColor}`}>
                {engineReadout.text}
              </div>
              <div className="text-[10px] text-[#788178] mt-1 whitespace-nowrap">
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
              aria-haspopup="menu"
              aria-label="Operator profile and quick navigation"
              className="flex items-center gap-2.5 min-h-[40px] p-1 sm:pr-2 rounded-[10px] hover:bg-[#F0F2ED] transition-colors cursor-pointer"
            >
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-[10px] bg-[#FFF8E3] border border-[#E7B900]/55 flex items-center justify-center font-bold text-xs text-[#211D0C] shrink-0"
              >
                OP
              </div>
              <div className="hidden xl:block text-left leading-none">
                <div className="text-[12px] font-semibold text-[#1D241E] whitespace-nowrap">
                  Vision Operator
                </div>
                <div className="text-[10px] text-[#788178] mt-1 whitespace-nowrap">
                  Local Session
                </div>
              </div>
              <ChevronDown
                size={13}
                className={`hidden sm:block text-[#788178] transition-transform duration-150 ${
                  profileOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {profileOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-[14px] bg-white border border-[#DCE1D9] shadow-lg p-2 z-50"
              >
                <div className="px-2.5 py-2 border-b border-[#EAECE6]">
                  <div className="text-xs font-semibold text-[#1D241E]">Vision Operator</div>
                  <div className="text-[11px] text-[#586258] mt-0.5">
                    Browser-local CV session · No cloud keys
                  </div>
                </div>

                <div className="pt-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('overview')}
                    className="w-full flex items-center gap-2.5 min-h-[38px] px-2.5 py-2 rounded-[8px] text-xs font-medium text-[#1D241E] hover:bg-[#F6F7F3] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Compass size={14} className="text-[#586258] shrink-0" />
                    <span>Platform Overview</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('edge-engine')}
                    className="w-full flex items-center gap-2.5 min-h-[38px] px-2.5 py-2 rounded-[8px] text-xs font-medium text-[#1D241E] hover:bg-[#F6F7F3] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Cpu size={14} className="text-[#586258] shrink-0" />
                    <span>Edge Engine Status</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('settings')}
                    className="w-full flex items-center gap-2.5 min-h-[38px] px-2.5 py-2 rounded-[8px] text-xs font-medium text-[#1D241E] hover:bg-[#F6F7F3] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Settings size={14} className="text-[#586258] shrink-0" />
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
