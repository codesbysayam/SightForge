'use client';

import React from 'react';
import {
  Compass,
  Camera,
  LayoutGrid,
  Activity,
  Settings,
  ShieldAlert,
  BarChart3,
  Cpu,
  ChevronLeft,
  ChevronRight,
  X,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  VideoOff,
  ArrowUpRight,
} from 'lucide-react';
import type { CVEngineStatus } from '../utils/cvEngine';
import type { BackendHealth } from '../lib/api/health';

export type WorkspaceTabId =
  | 'overview'
  | 'cameras'
  | 'fleet'
  | 'activity'
  | 'analytics'
  | 'alerts'
  | 'settings'
  | 'edge-engine';

interface SidebarProps {
  currentTab: WorkspaceTabId;
  onSelectTab: (tabId: WorkspaceTabId) => void;
  engineStatus: CVEngineStatus;
  engineLabel: string;
  activeCameraCount: number;
  apiHealth?: BackendHealth | null;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

interface NavGroup {
  section: string;
  items: {
    id: WorkspaceTabId;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    section: 'Workspace',
    items: [{ id: 'overview', label: 'Platform Overview', icon: Compass }],
  },
  {
    section: 'Monitoring',
    items: [
      { id: 'cameras', label: 'Live Cameras', icon: Camera },
      { id: 'fleet', label: 'Fleet Grid', icon: LayoutGrid },
    ],
  },
  {
    section: 'Intelligence',
    items: [
      { id: 'activity', label: 'Activity Log', icon: Activity },
      { id: 'analytics', label: 'CV Analytics', icon: BarChart3 },
      { id: 'alerts', label: 'Zones & Alerts', icon: ShieldAlert },
    ],
  },
  {
    section: 'System',
    items: [
      { id: 'settings', label: 'System Settings', icon: Settings },
      { id: 'edge-engine', label: 'Edge Engine', icon: Cpu },
    ],
  },
];

function EngineStatusPanel({
  engineStatus,
  engineLabel,
  activeCameraCount,
  apiHealth,
  onInspectEngine,
}: {
  engineStatus: CVEngineStatus;
  engineLabel: string;
  activeCameraCount: number;
  apiHealth?: BackendHealth | null;
  onInspectEngine: () => void;
}) {
  const statusInfo = (() => {
    switch (engineStatus) {
      case 'READY':
        return {
          title: engineLabel,
          detail:
            activeCameraCount > 0
              ? 'Browser inference active with greedy IoU tracking.'
              : 'Model ready for live webcam or static test frame.',
          icon: <CheckCircle2 size={14} className="text-[#42845A] shrink-0" />,
          tone: 'text-[#24633C]',
        };
      case 'INITIALIZING':
        return {
          title: 'Initializing Model',
          detail: 'Loading modular TensorFlow.js and COCO-SSD Lite.',
          icon: <Loader2 size={14} className="text-[#E8B900] animate-spin shrink-0" />,
          tone: 'text-[#705500]',
        };
      case 'MODEL_UNAVAILABLE':
        return {
          title: 'Model Unavailable',
          detail: 'Browser model failed to initialize. Open Edge Engine to retry.',
          icon: <AlertTriangle size={14} className="text-[#CE7186] shrink-0" />,
          tone: 'text-[#9B2242]',
        };
      case 'INFERENCE_ERROR':
        return {
          title: 'Inference Error',
          detail: 'Frame processing halted while camera feed stays independent.',
          icon: <AlertTriangle size={14} className="text-[#CE7186] shrink-0" />,
          tone: 'text-[#9B2242]',
        };
      case 'CAMERA_BLOCKED':
      default:
        return {
          title: 'Camera Standby',
          detail: 'Enable local webcam in Live Cameras or inspect the static demo.',
          icon: <VideoOff size={14} className="text-[#858A81] shrink-0" />,
          tone: 'text-[#555B53]',
        };
    }
  })();

  const apiSummary = !apiHealth
    ? 'API: Checking'
    : apiHealth.status === 'online'
    ? apiHealth.mode === 'local-edge'
      ? 'Local Edge Ready'
      : 'Remote API Online'
    : apiHealth.status === 'degraded'
    ? 'API Degraded'
    : 'API Offline';

  return (
    <div className="p-3 border-t border-[#EAECE5]">
      <button
        type="button"
        onClick={onInspectEngine}
        className="w-full text-left p-3.5 rounded-[12px] bg-[#F5F5F0] hover:bg-[#F0F1EB] border border-[#DFE1D9] transition-colors space-y-2 cursor-pointer group"
      >
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs font-semibold truncate ${statusInfo.tone}`}>
            {statusInfo.title}
          </span>
          {statusInfo.icon}
        </div>
        <p className="text-[11px] text-[#555B53] leading-relaxed">{statusInfo.detail}</p>
        <div className="pt-2 border-t border-[#DFE1D9]/80 flex items-center justify-between text-[11px] font-mono text-[#555B53]">
          <span className="truncate">{apiSummary}</span>
          <ArrowUpRight
            size={12}
            className="text-[#858A81] group-hover:text-[#191B18] transition-colors shrink-0"
          />
        </div>
      </button>
    </div>
  );
}

export default function Sidebar({
  currentTab,
  onSelectTab,
  engineStatus,
  engineLabel,
  activeCameraCount,
  apiHealth,
  isCollapsed = false,
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const handleNavigate = (tabId: WorkspaceTabId) => {
    onSelectTab(tabId);
    if (onCloseMobile) onCloseMobile();
  };

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-[#DFE1D9] select-none">
      {/* Sidebar Top Control */}
      <div
        className={`flex items-center px-4 py-3.5 border-b border-[#EAECE5] ${
          isCollapsed ? 'justify-center px-2' : 'justify-between'
        }`}
      >
        {!isCollapsed && (
          <span className="text-[11px] font-semibold tracking-[0.04em] text-[#858A81]">
            Navigation
          </span>
        )}
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="md:hidden p-1.5 rounded-[8px] text-[#555B53] hover:text-[#191B18] hover:bg-[#F0F1EB] cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        )}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden md:flex p-1.5 rounded-[8px] text-[#555B53] hover:text-[#191B18] hover:bg-[#F0F1EB] transition-colors cursor-pointer"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        )}
      </div>

      {/* Grouped Navigation Sections */}
      <nav
        aria-label="Workspace sections"
        className={`flex-1 overflow-y-auto custom-scroll ${
          isCollapsed ? 'px-2.5 py-4 space-y-4' : 'px-3 py-4 space-y-5'
        }`}
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.section} className="space-y-1">
            {!isCollapsed ? (
              <div className="px-3 pb-1 text-[11px] font-semibold text-[#858A81]">
                {group.section}
              </div>
            ) : (
              <div
                aria-hidden="true"
                className="mx-auto w-5 h-px bg-[#EAECE5] mb-2"
              />
            )}

            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={isCollapsed ? item.label : undefined}
                  title={isCollapsed ? item.label : undefined}
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full min-h-[40px] flex items-center gap-3 rounded-[10px] text-[13px] transition-all duration-150 whitespace-nowrap cursor-pointer ${
                    isCollapsed ? 'justify-center px-2' : 'px-3 py-2'
                  } ${
                    isActive
                      ? 'bg-[#FFF4C7]/75 text-[#191B18] font-semibold border border-[#E8B900]/55 shadow-2xs'
                      : 'text-[#555B53] hover:text-[#191B18] hover:bg-[#F5F5F0] font-medium border border-transparent'
                  }`}
                >
                  <Icon
                    size={17}
                    className={
                      isActive
                        ? 'text-[#705500] shrink-0'
                        : 'text-[#858A81] shrink-0'
                    }
                  />
                  {!isCollapsed && (
                    <span className="truncate text-left flex-1">{item.label}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Dynamic Runtime Engine Status Panel */}
      {!isCollapsed ? (
        <EngineStatusPanel
          engineStatus={engineStatus}
          engineLabel={engineLabel}
          activeCameraCount={activeCameraCount}
          apiHealth={apiHealth}
          onInspectEngine={() => handleNavigate('edge-engine')}
        />
      ) : (
        <div className="p-2.5 border-t border-[#EAECE5] flex justify-center">
          <button
            type="button"
            onClick={() => handleNavigate('edge-engine')}
            title={`Edge Engine: ${engineStatus}`}
            aria-label={`Open Edge Engine diagnostics (${engineStatus})`}
            className="w-10 h-10 rounded-[10px] bg-[#F5F5F0] hover:bg-[#F0F1EB] border border-[#DFE1D9] flex items-center justify-center cursor-pointer transition-colors"
          >
            {engineStatus === 'READY' ? (
              <CheckCircle2 size={16} className="text-[#42845A]" />
            ) : engineStatus === 'INITIALIZING' ? (
              <Loader2 size={16} className="text-[#E8B900] animate-spin" />
            ) : engineStatus === 'CAMERA_BLOCKED' ? (
              <VideoOff size={16} className="text-[#858A81]" />
            ) : (
              <AlertTriangle size={16} className="text-[#CE7186]" />
            )}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        className={`hidden md:block transition-[width] duration-200 shrink-0 ${
          isCollapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        {content}
      </aside>

      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-[#171A17]/40 z-40 md:hidden backdrop-blur-xs transition-opacity"
        />
      )}

      <div
        className={`fixed top-0 bottom-0 left-0 z-50 w-[272px] transform transition-transform duration-200 ease-out md:hidden ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {content}
      </div>
    </>
  );
}
