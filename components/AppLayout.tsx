'use client';

import React, { useCallback, useState } from 'react';
import Header from './Header';
import Sidebar from './Sidebar';
import CameraStream from './CameraStream';
import CVControlPanel from './CVControlPanel';
import { CVSettingsProvider } from '../context/CVSettingsContext';
import type { CVEngineStatus } from '../utils/cvEngine';
import { Camera, LayoutGrid, Activity, BarChart3, Settings } from 'lucide-react';

export default function AppLayout() {
  const [currentTab, setCurrentTab] = useState('cameras');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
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

  return (
    <CVSettingsProvider>
    <div className="flex flex-col min-h-screen bg-[#F7F7F3] text-[#1B1D1A]">
      {/* Top Header */}
      <Header
        activeCameraCount={headerMetrics.activeCameraCount}
        totalCameraCount={headerMetrics.totalCameraCount}
        totalTracks={headerMetrics.totalTracks}
        hasValidInference={headerMetrics.hasValidInference}
        liveLatencyMs={headerMetrics.liveLatencyMs}
        engineStatus={headerMetrics.engineStatus}
        engineLabel={headerMetrics.engineLabel}
        onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
      />

      {/* Main Body */}
      <div className="flex flex-1 relative overflow-hidden">
        {/* Sidebar */}
        <Sidebar
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        {/* Workspace Main Viewport */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-20 md:pb-8 w-full max-w-[1920px] mx-auto custom-scroll">
          {currentTab === 'cameras' && (
            <CameraStream onMetricsUpdate={handleMetricsUpdate} />
          )}
          {currentTab === 'fleet' && (
            <div className="p-8 bg-white rounded-xl border border-[#D9DCD5] text-center space-y-2">
              <h2 className="text-lg font-bold">Fleet Multi-Grid View</h2>
              <p className="text-xs text-[#747A73]">
                {headerMetrics.totalCameraCount} edge channels configured with hardware-accelerated inference.
              </p>
              <button
                onClick={() => setCurrentTab('cameras')}
                className="mt-4 px-4 py-2 bg-[#E7B900] text-[#111310] font-semibold text-xs rounded-lg hover:bg-[#D4A800]"
              >
                Return to Live Viewport
              </button>
            </div>
          )}
          {currentTab === 'activity' && (
            <div className="p-8 bg-white rounded-xl border border-[#D9DCD5] text-center space-y-2">
              <h2 className="text-lg font-bold">Real-time Activity Log</h2>
              <p className="text-xs text-[#747A73]">Historical timeline of person tracking events, zone boundaries, and detections.</p>
              <button
                onClick={() => setCurrentTab('cameras')}
                className="mt-4 px-4 py-2 bg-[#E7B900] text-[#111310] font-semibold text-xs rounded-lg hover:bg-[#D4A800]"
              >
                Return to Live Viewport
              </button>
            </div>
          )}
          {currentTab === 'analytics' && (
            <div className="p-8 bg-white rounded-xl border border-[#D9DCD5] text-center space-y-2">
              <h2 className="text-lg font-bold">Computer Vision Analytics</h2>
              <p className="text-xs text-[#747A73]">Occupancy metrics, dwell times, and edge inference latency diagnostics.</p>
              <button
                onClick={() => setCurrentTab('cameras')}
                className="mt-4 px-4 py-2 bg-[#E7B900] text-[#111310] font-semibold text-xs rounded-lg hover:bg-[#D4A800]"
              >
                Return to Live Viewport
              </button>
            </div>
          )}
          {currentTab === 'alerts' && (
            <div className="p-8 bg-white rounded-xl border border-[#D9DCD5] text-center space-y-2">
              <h2 className="text-lg font-bold">Zones &amp; Alerts</h2>
              <p className="text-xs text-[#747A73]">Configure perimeter intrusion zones, occupancy thresholds, and automated alert routing.</p>
              <button
                onClick={() => setCurrentTab('cameras')}
                className="mt-4 px-4 py-2 bg-[#E7B900] text-[#111310] font-semibold text-xs rounded-lg hover:bg-[#D4A800]"
              >
                Return to Live Viewport
              </button>
            </div>
          )}
          {currentTab === 'settings' && (
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#D9DCD5]">
                <div>
                  <h2 className="text-xl font-bold text-[#1B1D1A]">System Settings</h2>
                  <p className="text-xs text-[#555B55] mt-0.5">
                    Adjust YOLOv8 inference thresholds in real time across live camera streams.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentTab('cameras')}
                  className="px-4 py-2 bg-[#E7B900] text-[#111310] font-semibold text-xs rounded-lg hover:bg-[#D4A800] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Return to Live Viewport
                </button>
              </div>
              <CVControlPanel />
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Quick-Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-[#D9DCD5] z-30 px-3 py-2 flex items-center justify-around shadow-lg">
        <button
          onClick={() => setCurrentTab('cameras')}
          className={`flex flex-col items-center gap-1 text-[10px] font-medium ${
            currentTab === 'cameras' ? 'text-[#E7B900]' : 'text-[#747A73]'
          }`}
        >
          <Camera size={18} />
          <span>Cameras</span>
        </button>
        <button
          onClick={() => setCurrentTab('fleet')}
          className={`flex flex-col items-center gap-1 text-[10px] font-medium ${
            currentTab === 'fleet' ? 'text-[#E7B900]' : 'text-[#747A73]'
          }`}
        >
          <LayoutGrid size={18} />
          <span>Fleet</span>
        </button>
        <button
          onClick={() => setCurrentTab('activity')}
          className={`flex flex-col items-center gap-1 text-[10px] font-medium ${
            currentTab === 'activity' ? 'text-[#E7B900]' : 'text-[#747A73]'
          }`}
        >
          <Activity size={18} />
          <span>Activity</span>
        </button>
        <button
          onClick={() => setCurrentTab('analytics')}
          className={`flex flex-col items-center gap-1 text-[10px] font-medium ${
            currentTab === 'analytics' ? 'text-[#E7B900]' : 'text-[#747A73]'
          }`}
        >
          <BarChart3 size={18} />
          <span>Analytics</span>
        </button>
        <button
          onClick={() => setCurrentTab('settings')}
          className={`flex flex-col items-center gap-1 text-[10px] font-medium ${
            currentTab === 'settings' ? 'text-[#E7B900]' : 'text-[#747A73]'
          }`}
        >
          <Settings size={18} />
          <span>Settings</span>
        </button>
      </div>
    </div>
    </CVSettingsProvider>
  );
}
