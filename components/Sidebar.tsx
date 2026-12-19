'use client';

import React, { useEffect } from 'react';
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
    shortLabel: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }[];
}

export const WORKSPACE_NAV_GROUPS: NavGroup[] = [
  {
    section: 'Workspace',
    items: [
      { id: 'overview', label: 'Platform Overview', shortLabel: 'Overview', icon: Compass },
    ],
  },
  {
    section: 'Monitoring',
    items: [
      { id: 'cameras', label: 'Live Cameras', shortLabel: 'Cameras', icon: Camera },
      { id: 'fleet', label: 'Fleet Grid', shortLabel: 'Fleet', icon: LayoutGrid },
    ],
  },
  {
    section: 'Intelligence',
    items: [
      { id: 'activity', label: 'Activity Log', shortLabel: 'Activity', icon: Activity },
      { id: 'analytics', label: 'CV Analytics', shortLabel: 'Analytics', icon: BarChart3 },
      { id: 'alerts', label: 'Zones & Alerts', shortLabel: 'Alerts', icon: ShieldAlert },
    ],
  },
  {
    section: 'System',
    items: [
      { id: 'settings', label: 'System Settings', shortLabel: 'Settings', icon: Settings },
      { id: 'edge-engine', label: 'Edge Engine', shortLabel: 'Engine', icon: Cpu },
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
              ? 'Browser person-only inference running with velocity IoU tracking.'
              : 'Model ready for local camera stream or static demo frame.',
          icon: <CheckCircle2 size={14} className="text-[#38BDF8] shrink-0" />,
          tone: 'text-[#38BDF8]',
        };
      case 'INITIALIZING':
        return {
          title: 'Loading model',
          detail: 'Initializing modular TensorFlow.js and COCO-SSD Lite.',
          icon: <Loader2 size={14} className="text-[#F59E0B] animate-spin shrink-0" />,
          tone: 'text-[#F59E0B]',
        };
      case 'MODEL_UNAVAILABLE':
        return {
          title: 'Model unavailable',
          detail: 'Browser CV model failed to load. Open Edge Engine to retry.',
          icon: <AlertTriangle size={14} className="text-[#F43F5E] shrink-0" />,
          tone: 'text-[#FDA4AF]',
        };
      case 'INFERENCE_ERROR':
        return {
          title: 'Inference error',
          detail: 'Frame processing halted while camera feed stays independent.',
          icon: <AlertTriangle size={14} className="text-[#F43F5E] shrink-0" />,
          tone: 'text-[#FDA4AF]',
        };
      case 'CAMERA_BLOCKED':
      default:
        return {
          title: 'Camera standby',
          detail: 'Enable local camera in Live Cameras or inspect the demo frame.',
          icon: <VideoOff size={14} className="text-[#94A3B8] shrink-0" />,
          tone: 'text-[#CBD5E1]',
        };
    }
  })();

  const apiSummary = !apiHealth
    ? 'Node: Checking'
    : apiHealth.status === 'online'
    ? apiHealth.mode === 'local-edge'
      ? 'Local Edge Ready'
      : 'Remote Node Online'
    : apiHealth.status === 'degraded'
    ? 'Node Degraded'
    : 'Node Offline';

  return (
    <div className="p-3 border-t border-[rgba(226,232,240,0.08)]">
      <button
        type="button"
        onClick={onInspectEngine}
        className="w-full text-left p-3.5 rounded-[10px] bg-[#131925] hover:bg-[#1E2738] border border-[rgba(226,232,240,0.14)] transition-colors space-y-2 cursor-pointer group"
      >
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs font-semibold truncate ${statusInfo.tone}`}>
            {statusInfo.title}
          </span>
          {statusInfo.icon}
        </div>
        <p className="text-[11px] text-[#94A3B8] leading-relaxed">{statusInfo.detail}</p>
        <div className="pt-2 border-t border-[rgba(226,232,240,0.08)] flex items-center justify-between text-[11px] font-mono text-[#CBD5E1]">
          <span className="truncate">{apiSummary}</span>
          <ArrowUpRight
            size={12}
            className="text-[#94A3B8] group-hover:text-[#38BDF8] transition-colors shrink-0"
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
  useEffect(() => {
    if (!isMobileOpen || !onCloseMobile) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const handleNavigate = (tabId: WorkspaceTabId) => {
    onSelectTab(tabId);
    if (onCloseMobile) onCloseMobile();
  };

  const renderSidebarContent = (compact: boolean, isDrawer: boolean) => (
    <div className="flex flex-col h-full bg-[#171E2C] border-r border-[rgba(226,232,240,0.12)] select-none">
      {/* Sidebar Top Control */}
      <div
        className={`flex items-center px-4 py-3.5 border-b border-[rgba(226,232,240,0.08)] ${
          compact ? 'justify-center px-2' : 'justify-between'
        }`}
      >
        {!compact && (
          <div className="min-w-0">
            <span className="text-[11px] font-mono font-semibold tracking-[0.06em] uppercase text-[#38BDF8] block">
              Workspace
            </span>
            {isDrawer && (
              <span className="text-[12px] font-bold text-[#F8FAFC] block mt-0.5 truncate">
                Edge Station 01
              </span>
            )}
          </div>
        )}
        {isDrawer && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[8px] text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#1E2738] cursor-pointer transition-colors"
            aria-label="Close navigation drawer"
          >
            <X size={18} />
          </button>
        )}
        {!isDrawer && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:flex min-w-[36px] min-h-[36px] items-center justify-center rounded-[8px] text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#1E2738] transition-colors cursor-pointer"
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {compact ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        )}
        {!isDrawer && compact && (
          <span className="lg:hidden text-[10px] font-bold tracking-[0.06em] text-[#94A3B8]">
            NAV
          </span>
        )}
      </div>

      {/* Grouped Navigation Sections */}
      <nav
        aria-label={isDrawer ? 'Mobile and tablet workspace navigation' : 'Workspace sections'}
        className={`flex-1 overflow-y-auto custom-scroll ${
          compact ? 'px-2.5 py-4 space-y-4' : 'px-3 py-4 space-y-5'
        }`}
      >
        {WORKSPACE_NAV_GROUPS.map((group) => (
          <div key={group.section} className="space-y-1">
            {!compact ? (
              <div className="px-3 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.06em] text-[#94A3B8]">
                {group.section}
              </div>
            ) : (
              <div
                aria-hidden="true"
                className="mx-auto w-5 h-px bg-[rgba(226,232,240,0.12)] mb-2"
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
                  aria-label={compact ? item.label : undefined}
                  title={compact ? item.label : undefined}
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full min-h-[42px] flex items-center gap-3 rounded-[8px] text-[13px] transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                    compact ? 'justify-center px-2' : 'px-3 py-2'
                  } ${
                    isActive
                      ? 'bg-[#3B82F6] text-white font-semibold border border-[#3B82F6]'
                      : 'text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#1E2738] font-medium border border-transparent'
                  }`}
                >
                  <Icon
                    size={17}
                    className={
                      isActive ? 'text-white shrink-0' : 'text-[#94A3B8] shrink-0'
                    }
                  />
                  {!compact && (
                    <span className="truncate text-left flex-1">{item.label}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Dynamic Runtime Engine Status Panel */}
      {!compact ? (
        <EngineStatusPanel
          engineStatus={engineStatus}
          engineLabel={engineLabel}
          activeCameraCount={activeCameraCount}
          apiHealth={apiHealth}
          onInspectEngine={() => handleNavigate('edge-engine')}
        />
      ) : (
        <div className="p-2.5 border-t border-[rgba(226,232,240,0.08)] flex justify-center">
          <button
            type="button"
            onClick={() => handleNavigate('edge-engine')}
            title={`Edge Engine: ${engineStatus}`}
            aria-label={`Open Edge Engine diagnostics (${engineStatus})`}
            className="w-10 h-10 rounded-[8px] bg-[#131925] hover:bg-[#1E2738] border border-[rgba(226,232,240,0.14)] flex items-center justify-center cursor-pointer transition-colors"
          >
            {engineStatus === 'READY' ? (
              <CheckCircle2 size={16} className="text-[#38BDF8]" />
            ) : engineStatus === 'INITIALIZING' ? (
              <Loader2 size={16} className="text-[#F59E0B] animate-spin" />
            ) : engineStatus === 'CAMERA_BLOCKED' ? (
              <VideoOff size={16} className="text-[#94A3B8]" />
            ) : (
              <AlertTriangle size={16} className="text-[#F43F5E]" />
            )}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Tablet Compact Icon Rail (768px - 1023px) */}
      <aside
        aria-label="Tablet navigation rail"
        className="hidden md:block lg:hidden w-[76px] shrink-0"
      >
        {renderSidebarContent(true, false)}
      </aside>

      {/* Desktop Persistent Collapsible Sidebar (>= 1024px) */}
      <aside
        aria-label="Desktop navigation sidebar"
        className={`hidden lg:block transition-[width] duration-200 shrink-0 ${
          isCollapsed ? 'w-[76px]' : 'w-[256px]'
        }`}
      >
        {renderSidebarContent(isCollapsed, false)}
      </aside>

      {/* Mobile & Tablet Slide-Out Navigation Drawer Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          aria-hidden="true"
          className="fixed inset-0 bg-[#090D14]/65 z-40 lg:hidden backdrop-blur-xs transition-opacity"
        />
      )}

      {/* Mobile & Tablet Slide-Out Navigation Drawer (< 1024px) */}
      <div
        role={isMobileOpen ? 'dialog' : undefined}
        aria-modal={isMobileOpen || undefined}
        aria-hidden={!isMobileOpen}
        inert={!isMobileOpen ? true : undefined}
        aria-label={isMobileOpen ? 'Workspace navigation drawer' : undefined}
        className={`fixed top-0 bottom-0 left-0 z-50 w-[280px] transform transition-transform duration-200 ease-out lg:hidden ${
          isMobileOpen
            ? 'translate-x-0 visible'
            : '-translate-x-full pointer-events-none invisible'
        }`}
      >
        {renderSidebarContent(false, true)}
      </div>
    </>
  );
}
