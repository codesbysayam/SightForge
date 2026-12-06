'use client';

import React, { useCallback, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Header from './Header';
import Sidebar, { type WorkspaceTabId } from './Sidebar';
import LiveCamerasPage from './pages/LiveCamerasPage';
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
import {
  Camera,
  LayoutGrid,
  Activity,
  BarChart3,
  Cpu,
  Compass,
} from 'lucide-react';

const TabLoadingFallback = () => (
  <div className="sf-panel p-10 text-center text-xs text-[#555B53]">
    Loading workspace view...
  </div>
);

const OverviewPage = dynamic(() => import('./pages/OverviewPage'), {
  loading: TabLoadingFallback,
});
const FleetGridPage = dynamic(() => import('./pages/FleetGridPage'), {
  loading: TabLoadingFallback,
});
const ActivityLogPage = dynamic(() => import('./pages/ActivityLogPage'), {
  loading: TabLoadingFallback,
});
const AnalyticsPage = dynamic(() => import('./pages/AnalyticsPage'), {
  ssr: false,
  loading: TabLoadingFallback,
});
const ZonesAlertsPage = dynamic(() => import('./pages/ZonesAlertsPage'), {
  loading: TabLoadingFallback,
});
const SettingsPage = dynamic(() => import('./pages/SettingsPage'), {
  loading: TabLoadingFallback,
});
const EdgeEnginePage = dynamic(() => import('./pages/EdgeEnginePage'), {
  loading: TabLoadingFallback,
});

export default function AppLayout() {
  const [currentTab, setCurrentTab] = useState<WorkspaceTabId>('cameras');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Shared real session state across operational pages
  const [cameras, setCameras] = useState<CameraData[]>(INITIAL_CAMERAS);
  const [selectedCameraId, setSelectedCameraId] = useState<string>(INITIAL_CAMERAS[0].id);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [telemetrySamples, setTelemetrySamples] = useState<TelemetrySample[]>([]);
  const [apiHealth, setApiHealth] = useState<BackendHealth | null>(null);
  const [isCheckingApi, setIsCheckingApi] = useState<boolean>(false);
  const [apiHealthCheckTrigger, setApiHealthCheckTrigger] = useState<number>(0);
  const [engineRetryTrigger, setEngineRetryTrigger] = useState<number>(0);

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
      setHeaderMetrics(metrics);
    },
    []
  );

  const handleEventLogged = useCallback((event: ActivityEvent) => {
    setEvents((prev) => [event, ...prev.slice(0, 199)]);
  }, []);

  const handleTelemetrySample = useCallback(
    (sample: TelemetrySample, cameraName: string) => {
      setTelemetrySamples((prev) => [...prev.slice(-59), sample]);

      // Evaluate enabled occupancy rules against real live person count (10s cooldown per rule)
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

  const handleInspectCamera = useCallback((cameraId: string) => {
    setSelectedCameraId(cameraId);
    setCurrentTab('cameras');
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

  return (
    <CVSettingsProvider>
      <div className="flex flex-col min-h-screen bg-[#F5F5F0] text-[#191B18]">
        {/* Top Workspace Header */}
        <Header
          activeCameraCount={headerMetrics.activeCameraCount}
          totalCameraCount={headerMetrics.totalCameraCount}
          totalTracks={headerMetrics.totalTracks}
          hasValidInference={headerMetrics.hasValidInference}
          liveLatencyMs={headerMetrics.liveLatencyMs}
          engineStatus={headerMetrics.engineStatus}
          engineLabel={headerMetrics.engineLabel}
          apiHealth={apiHealth}
          onSelectTab={setCurrentTab}
          onSelectOverview={() => setCurrentTab('overview')}
          onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        />

        {/* Workspace Shell */}
        <div className="flex flex-1 relative overflow-hidden">
          {/* Grouped Sidebar with Dynamic Runtime Engine Status */}
          <Sidebar
            currentTab={currentTab}
            onSelectTab={setCurrentTab}
            engineStatus={headerMetrics.engineStatus}
            engineLabel={headerMetrics.engineLabel}
            activeCameraCount={headerMetrics.activeCameraCount}
            apiHealth={apiHealth}
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            isMobileOpen={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
          />

          {/* Main Content Viewport */}
          <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-7 lg:px-10 lg:py-8 pb-24 md:pb-10 w-full max-w-[1520px] mx-auto custom-scroll">
            {/* Keep LiveCamerasPage mounted so active webcam & telemetry persist across tab navigation */}
            <div className={currentTab === 'cameras' ? 'block' : 'hidden'}>
              <LiveCamerasPage
                selectedCameraId={selectedCameraId}
                onSelectCameraId={setSelectedCameraId}
                onCamerasChange={setCameras}
                onEventLogged={handleEventLogged}
                onTelemetrySample={handleTelemetrySample}
                onWebcamStateChange={setWebcamState}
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
                  onOpenLiveCameras={() => setCurrentTab('cameras')}
                  onOpenSettings={() => setCurrentTab('settings')}
                  onOpenEdgeEngine={() => setCurrentTab('edge-engine')}
                  onOpenActivityLog={() => setCurrentTab('activity')}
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
                  onOpenLiveCameras={() => setCurrentTab('cameras')}
                />
              </PageTransition>
            )}

            {currentTab === 'analytics' && (
              <PageTransition pageKey="analytics">
                <AnalyticsPage
                  samples={telemetrySamples}
                  engineLabel={headerMetrics.engineLabel}
                  onOpenLiveCameras={() => setCurrentTab('cameras')}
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
                  onRecheckApi={() => setApiHealthCheckTrigger((n) => n + 1)}
                  onOpenLiveCameras={() => setCurrentTab('cameras')}
                  onOpenEdgeEngine={() => setCurrentTab('edge-engine')}
                />
              </PageTransition>
            )}

            {currentTab === 'edge-engine' && (
              <PageTransition pageKey="edge-engine">
                <EdgeEnginePage
                  snapshot={engineSnapshot}
                  apiHealth={apiHealth}
                  isCheckingApi={isCheckingApi}
                  onRetryEngine={() => setEngineRetryTrigger((n) => n + 1)}
                  onRecheckApi={() => setApiHealthCheckTrigger((n) => n + 1)}
                  onOpenLiveCameras={() => setCurrentTab('cameras')}
                />
              </PageTransition>
            )}
          </main>
        </div>

        {/* Mobile Bottom Navigation Bar (Compact <= 56px) */}
        <nav
          aria-label="Mobile quick navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 h-14 bg-white/95 backdrop-blur-xs border-t border-[#DFE1D9] z-30 px-1.5 flex items-center justify-around"
        >
          {(
            [
              { id: 'overview', label: 'Overview', icon: Compass },
              { id: 'cameras', label: 'Cameras', icon: Camera },
              { id: 'fleet', label: 'Fleet', icon: LayoutGrid },
              { id: 'activity', label: 'Activity', icon: Activity },
              { id: 'analytics', label: 'Analytics', icon: BarChart3 },
              { id: 'edge-engine', label: 'Engine', icon: Cpu },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setCurrentTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px] text-[10px] font-medium cursor-pointer transition-colors ${
                  isActive ? 'text-[#705500] font-semibold' : 'text-[#555B53]'
                }`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </CVSettingsProvider>
  );
}
