'use client';

import React, { useCallback, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Header from './Header';
import Sidebar, { WORKSPACE_NAV_GROUPS, type WorkspaceTabId } from './Sidebar';
import LiveCamerasPage from './pages/LiveCamerasPage';
import { LoadingState } from './ui/LoadingState';
import { PageTransition } from './motion/Reveal';
import type { TelemetrySample } from './pages/AnalyticsPage';
import type {
  OccupancyAlertRule,
  TriggeredSessionAlert,
} from './pages/ZonesAlertsPage';
import {
  INITIAL_CAMERAS,
  type ActivityEvent,
  type CameraData,
  type EngineDiagnosticsSnapshot,
} from './CameraStream';
import { CVSettingsProvider } from '../context/CVSettingsContext';
import { createEmptyCVFrame } from '../hooks/useCVFrame';
import type { CVEngineStatus } from '../utils/cvEngine';
import type { BackendHealth } from '../lib/api/health';
import type { CameraStatus } from '../hooks/useCamera';
import { useThrottledTrigger } from '../hooks/useThrottledTrigger';

const TabLoadingFallback = () => (
  <LoadingState variant="skeleton" label="Loading workspace view..." />
);

const OverviewPage = dynamic(() => import('./pages/OverviewPage'), {
  ssr: false,
  loading: TabLoadingFallback,
});
const FleetGridPage = dynamic(() => import('./pages/FleetGridPage'), {
  ssr: false,
  loading: TabLoadingFallback,
});
const ActivityLogPage = dynamic(() => import('./pages/ActivityLogPage'), {
  ssr: false,
  loading: TabLoadingFallback,
});
const AnalyticsPage = dynamic(() => import('./pages/AnalyticsPage'), {
  ssr: false,
  loading: TabLoadingFallback,
});
const ZonesAlertsPage = dynamic(() => import('./pages/ZonesAlertsPage'), {
  ssr: false,
  loading: TabLoadingFallback,
});
const SettingsPage = dynamic(() => import('./pages/SettingsPage'), {
  ssr: false,
  loading: TabLoadingFallback,
});
const EdgeEnginePage = dynamic(() => import('./pages/EdgeEnginePage'), {
  ssr: false,
  loading: TabLoadingFallback,
});

const FLAT_NAV_ITEMS = WORKSPACE_NAV_GROUPS.flatMap((group) => group.items);

export default function AppLayout() {
  const [currentTab, setCurrentTab] = useState<WorkspaceTabId>('cameras');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [cameras, setCameras] = useState<CameraData[]>(INITIAL_CAMERAS);
  const [selectedCameraId, setSelectedCameraId] = useState<string>(INITIAL_CAMERAS[0].id);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [telemetrySamples, setTelemetrySamples] = useState<TelemetrySample[]>([]);
  const [apiHealth, setApiHealth] = useState<BackendHealth | null>(null);
  const [isCheckingApi, setIsCheckingApi] = useState<boolean>(false);
  const [apiHealthCheckTrigger, setApiHealthCheckTrigger] = useState<number>(0);
  const [engineRetryTrigger, setEngineRetryTrigger] = useState<number>(0);
  const throttledHealthTrigger = useThrottledTrigger(2000);
  const throttledEngineTrigger = useThrottledTrigger(2000);

  const [webcamState, setWebcamState] = useState<{
    status: CameraStatus;
    resolution: string | null;
    liveFps: number | null;
    lastFrameTime: string | null;
  }>({
    status: 'idle',
    resolution: null,
    liveFps: null,
    lastFrameTime: null,
  });

  const [engineSnapshot, setEngineSnapshot] = useState<EngineDiagnosticsSnapshot>({
    cvFrame: createEmptyCVFrame(INITIAL_CAMERAS[0].id),
    droppedFrameCount: 0,
    isStale: false,
    isModelReady: false,
    isModelInitializing: false,
    cvError: null,
    engineStatus: 'CAMERA_BLOCKED',
    engineLabel: 'COCO-SSD Edge',
    liveFps: null,
    liveLatencyMs: 0,
    activeCameraName: INITIAL_CAMERAS[0].name,
    activeSourceType: INITIAL_CAMERAS[0].source_type,
    cameraStatus: 'idle',
  });

  const [alertRules, setAlertRules] = useState<OccupancyAlertRule[]>([
    {
      id: 'rule-presence-2',
      name: 'Multi-Person Presence',
      maxPersons: 2,
      severity: 'warning',
      enabled: true,
    },
  ]);
  const [triggeredAlerts, setTriggeredAlerts] = useState<TriggeredSessionAlert[]>([]);
  const lastAlertTimeByRuleRef = useRef<Record<string, number>>({});

  const [headerMetrics, setHeaderMetrics] = useState<{
    activeCameraCount: number;
    totalCameraCount: number;
    totalTracks: number;
    hasValidInference: boolean;
    liveLatencyMs: number;
    engineStatus: CVEngineStatus;
    engineLabel: string;
  }>({
    activeCameraCount: 0,
    totalCameraCount: 1,
    totalTracks: 0,
    hasValidInference: false,
    liveLatencyMs: 0,
    engineStatus: 'CAMERA_BLOCKED',
    engineLabel: 'COCO-SSD Edge',
  });

  const handleMetricsUpdate = useCallback(
    (metrics: {
      activeCameraCount: number;
      totalCameraCount: number;
      totalTracks: number;
      hasValidInference: boolean;
      liveLatencyMs: number;
      engineStatus: CVEngineStatus;
      engineLabel: string;
    }) => {
      setHeaderMetrics((prev) => {
        if (
          prev.activeCameraCount === metrics.activeCameraCount &&
          prev.totalCameraCount === metrics.totalCameraCount &&
          prev.totalTracks === metrics.totalTracks &&
          prev.hasValidInference === metrics.hasValidInference &&
          prev.liveLatencyMs === metrics.liveLatencyMs &&
          prev.engineStatus === metrics.engineStatus &&
          prev.engineLabel === metrics.engineLabel
        ) {
          return prev;
        }
        return metrics;
      });
    },
    []
  );

  const handleWebcamStateChange = useCallback(
    (next: {
      status: CameraStatus;
      resolution: string | null;
      liveFps: number | null;
      lastFrameTime: string | null;
    }) => {
      setWebcamState((prev) => {
        if (
          prev.status === next.status &&
          prev.resolution === next.resolution &&
          prev.liveFps === next.liveFps &&
          prev.lastFrameTime === next.lastFrameTime
        ) {
          return prev;
        }
        return next;
      });
    },
    []
  );

  const handleEventLogged = useCallback((event: ActivityEvent) => {
    setEvents((prev) => [event, ...prev.slice(0, 199)]);
  }, []);

  const handleTelemetrySample = useCallback(
    (sample: TelemetrySample, cameraName: string) => {
      setTelemetrySamples((prev) => [...prev.slice(-59), sample]);

      const now = Date.now();
      setAlertRules((currentRules) => {
        const fired: TriggeredSessionAlert[] = [];
        for (const rule of currentRules) {
          if (!rule.enabled) continue;
          if (sample.personCount >= rule.maxPersons) {
            const lastFired = lastAlertTimeByRuleRef.current[rule.id] ?? 0;
            if (now - lastFired >= 10000) {
              lastAlertTimeByRuleRef.current[rule.id] = now;
              fired.push({
                id: `${rule.id}-${sample.id}-${now}`,
                ruleName: rule.name,
                cameraName,
                observedPersons: sample.personCount,
                threshold: rule.maxPersons,
                severity: rule.severity ?? 'warning',
                acknowledged: false,
                timestamp: new Date().toLocaleTimeString(),
              });
            }
          }
        }
        if (fired.length > 0) {
          setTriggeredAlerts((prev) => [...fired, ...prev.slice(0, 49)]);
        }
        return currentRules;
      });
    },
    []
  );

  const handleApiHealthChange = useCallback(
    (health: BackendHealth | null, checking: boolean) => {
      setApiHealth(health);
      setIsCheckingApi(checking);
    },
    []
  );

  const handleSelectTab = useCallback((tab: WorkspaceTabId) => {
    setCurrentTab(tab);
    setIsMobileMenuOpen(false);
  }, []);

  const handleInspectCamera = useCallback((cameraId: string) => {
    setSelectedCameraId(cameraId);
    setCurrentTab('cameras');
    setIsMobileMenuOpen(false);
  }, []);

  const handleAddRule = useCallback((rule: Omit<OccupancyAlertRule, 'id'>) => {
    setAlertRules((prev) => [
      ...prev,
      {
        ...rule,
        id: `rule-${Date.now()}`,
      },
    ]);
  }, []);

  const handleToggleRule = useCallback((id: string) => {
    setAlertRules((prev) =>
      prev.map((rule) =>
        rule.id === id ? { ...rule, enabled: !rule.enabled } : rule
      )
    );
  }, []);

  const handleDeleteRule = useCallback((id: string) => {
    setAlertRules((prev) => prev.filter((rule) => rule.id !== id));
  }, []);

  const handleAcknowledgeAlert = useCallback((id: string) => {
    setTriggeredAlerts((prev) =>
      prev.map((alert) =>
        alert.id === id ? { ...alert, acknowledged: true } : alert
      )
    );
  }, []);

  const handleRecheckApi = useCallback(() => {
    throttledHealthTrigger(setApiHealthCheckTrigger);
  }, [throttledHealthTrigger]);

  const handleRetryEngine = useCallback(() => {
    throttledEngineTrigger(setEngineRetryTrigger);
  }, [throttledEngineTrigger]);

  return (
    <CVSettingsProvider>
      <div className="flex flex-col min-h-screen bg-[#0F141E] text-[#F8FAFC]">
        <Header
          currentTab={currentTab}
          activeCameraCount={headerMetrics.activeCameraCount}
          totalCameraCount={headerMetrics.totalCameraCount}
          totalTracks={headerMetrics.totalTracks}
          hasValidInference={headerMetrics.hasValidInference}
          isStaticDemoActive={engineSnapshot.activeSourceType === 'demo_image'}
          liveLatencyMs={headerMetrics.liveLatencyMs}
          engineStatus={headerMetrics.engineStatus}
          engineLabel={headerMetrics.engineLabel}
          apiHealth={apiHealth}
          onSelectTab={handleSelectTab}
          onSelectOverview={() => handleSelectTab('overview')}
          onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
        />

        <div className="flex flex-1 min-w-0 relative">
          <Sidebar
            currentTab={currentTab}
            onSelectTab={handleSelectTab}
            engineStatus={headerMetrics.engineStatus}
            engineLabel={headerMetrics.engineLabel}
            activeCameraCount={headerMetrics.activeCameraCount}
            apiHealth={apiHealth}
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
            isMobileOpen={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
          />

          <main className="flex-1 min-w-0 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7 pb-10 sf-page">
            {/* Non-sticky mobile workspace strip for instant 1-tap switching across all 8 views without sticky chrome bloat */}
            <nav
              aria-label="Mobile quick workspace views"
              className="md:hidden -mx-1 mb-5 pb-2 flex items-center gap-1.5 overflow-x-auto custom-scroll"
            >
              {FLAT_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleSelectTab(item.id)}
                    className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-[8px] text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                      isActive
                        ? 'bg-[#3B82F6] border-[#3B82F6] text-white font-semibold'
                        : 'bg-[#171E2C] border-[rgba(226,232,240,0.14)] text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#1E2738] font-medium'
                    }`}
                  >
                    <Icon size={14} className={isActive ? 'text-white' : 'text-[#94A3B8]'} />
                    <span>{item.shortLabel}</span>
                  </button>
                );
              })}
            </nav>

            {/* Keep LiveCamerasPage mounted so active webcam & telemetry persist across tab switches */}
            <div className={currentTab === 'cameras' ? 'block' : 'hidden'}>
              <LiveCamerasPage
                selectedCameraId={selectedCameraId}
                onSelectCameraId={setSelectedCameraId}
                onCamerasChange={setCameras}
                sessionEvents={events}
                telemetrySamples={telemetrySamples}
                onEventLogged={handleEventLogged}
                onTelemetrySample={handleTelemetrySample}
                onWebcamStateChange={handleWebcamStateChange}
                onApiHealthChange={handleApiHealthChange}
                apiHealthCheckTrigger={apiHealthCheckTrigger}
                engineRetryTrigger={engineRetryTrigger}
                onEngineSnapshot={setEngineSnapshot}
                onMetricsUpdate={handleMetricsUpdate}
              />
            </div>

            {currentTab === 'overview' && (
              <PageTransition pageKey="overview">
                <OverviewPage
                  activeCameraCount={headerMetrics.activeCameraCount}
                  totalCameraCount={headerMetrics.totalCameraCount}
                  totalTracks={headerMetrics.totalTracks}
                  hasValidInference={headerMetrics.hasValidInference}
                  liveLatencyMs={headerMetrics.liveLatencyMs}
                  engineStatus={headerMetrics.engineStatus}
                  engineLabel={headerMetrics.engineLabel}
                  apiHealth={apiHealth}
                  cameras={cameras}
                  webcamStatus={webcamState.status}
                  recentEvents={events}
                  onInspectCamera={handleInspectCamera}
                  onOpenLiveCameras={() => handleSelectTab('cameras')}
                  onOpenSettings={() => handleSelectTab('settings')}
                  onOpenEdgeEngine={() => handleSelectTab('edge-engine')}
                  onOpenActivityLog={() => handleSelectTab('activity')}
                />
              </PageTransition>
            )}

            {currentTab === 'fleet' && (
              <PageTransition pageKey="fleet">
                <FleetGridPage
                  cameras={cameras}
                  selectedCameraId={selectedCameraId}
                  webcamStatus={webcamState.status}
                  webcamResolution={webcamState.resolution}
                  liveFps={webcamState.liveFps}
                  lastFrameTime={webcamState.lastFrameTime}
                  activeTracks={headerMetrics.totalTracks}
                  hasValidInference={headerMetrics.hasValidInference}
                  onInspectCamera={handleInspectCamera}
                />
              </PageTransition>
            )}

            {currentTab === 'activity' && (
              <PageTransition pageKey="activity">
                <ActivityLogPage
                  events={events}
                  onClearEvents={() => setEvents([])}
                  onOpenLiveCameras={() => handleSelectTab('cameras')}
                />
              </PageTransition>
            )}

            {currentTab === 'analytics' && (
              <PageTransition pageKey="analytics">
                <AnalyticsPage
                  samples={telemetrySamples}
                  engineLabel={headerMetrics.engineLabel}
                  onOpenLiveCameras={() => handleSelectTab('cameras')}
                />
              </PageTransition>
            )}

            {currentTab === 'alerts' && (
              <PageTransition pageKey="alerts">
                <ZonesAlertsPage
                  rules={alertRules}
                  triggeredAlerts={triggeredAlerts}
                  onAddRule={handleAddRule}
                  onToggleRule={handleToggleRule}
                  onDeleteRule={handleDeleteRule}
                  onAcknowledgeAlert={handleAcknowledgeAlert}
                  onClearTriggered={() => setTriggeredAlerts([])}
                />
              </PageTransition>
            )}

            {currentTab === 'settings' && (
              <PageTransition pageKey="settings">
                <SettingsPage
                  engineStatus={headerMetrics.engineStatus}
                  engineLabel={headerMetrics.engineLabel}
                  apiHealth={apiHealth}
                  isCheckingApi={isCheckingApi}
                  isSidebarCollapsed={isSidebarCollapsed}
                  onToggleSidebarCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
                  onRecheckApi={handleRecheckApi}
                  onOpenLiveCameras={() => handleSelectTab('cameras')}
                  onOpenEdgeEngine={() => handleSelectTab('edge-engine')}
                />
              </PageTransition>
            )}

            {currentTab === 'edge-engine' && (
              <PageTransition pageKey="edge-engine">
                <EdgeEnginePage
                  snapshot={engineSnapshot}
                  apiHealth={apiHealth}
                  isCheckingApi={isCheckingApi}
                  onRetryEngine={handleRetryEngine}
                  onRecheckApi={handleRecheckApi}
                  onOpenLiveCameras={() => handleSelectTab('cameras')}
                />
              </PageTransition>
            )}
          </main>
        </div>
      </div>
    </CVSettingsProvider>
  );
}
