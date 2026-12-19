'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  Download,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Eye,
  EyeOff,
  Clock,
  Bug,
  RefreshCw,
  Tag,
  Hash,
  Percent,
  RotateCcw,
  Layers,
  VideoOff,
  Image as ImageIcon,
  Camera,
} from 'lucide-react';
import { ObjectDetectionOverlay } from './ObjectDetectionOverlay';
import CVDebugPanel from './CVDebugPanel';
import CameraPermissionView from './CameraPermissionView';
import {
  PageHeader,
  StatusBadge,
  ErrorState,
  SearchInput,
  Button,
  type StatusTone,
} from './ui';
import { useCVFrame, type CVFrame } from '../hooks/useCVFrame';
import { useCamera, type CameraStatus } from '../hooks/useCamera';
import {
  CV_PRESETS,
  MAX_THRESHOLD,
  MIN_THRESHOLD,
  useCVSettings,
} from '../context/CVSettingsContext';
import { cvEngine, type CVEngineStatus } from '../utils/cvEngine';
import { publicConfig } from '../config/env';
import {
  checkBackendHealth,
  resolveHealthUrl,
  type BackendHealth,
} from '../lib/api/health';
import { downloadActivityEventsCsv } from '../utils/csvExport';
import type { TelemetrySample } from './pages/AnalyticsPage';

export const CLASS_COLORS: Record<string, string> = {
  Person: '#B2C73A',
  Car: '#93C5FD',
  Truck: '#ECD06F',
  Forklift: '#D2FF00',
  Briefcase: '#DDE1D2',
  Backpack: '#B2C73A',
  Box: '#DF6C4F',
};

export type CameraSourceType = 'hardware_webcam' | 'demo_image' | 'rtsp_pending';

export interface CameraData {
  id: string;
  name: string;
  source_type: CameraSourceType;
  rtsp_url: string;
  is_active: boolean;
  location: string;
  resolution: string;
  fps: number;
  bitrate: string;
  device_status: 'connected' | 'standby' | 'demo' | 'pending' | 'offline';
  gpu_allocated: string;
  active_tracks: number;
  classes: string[];
  feed_url: string;
}

export interface ActivityEvent {
  id: string;
  cameraName: string;
  className: string;
  confidence: number;
  trackId: string | number;
  timestamp: string;
  recordedAtMs?: number;
}

export interface EngineDiagnosticsSnapshot {
  cvFrame: CVFrame;
  droppedFrameCount: number;
  isStale: boolean;
  isModelReady: boolean;
  isModelInitializing: boolean;
  cvError: string | null;
  engineStatus: CVEngineStatus;
  engineLabel: string;
  liveFps: number | null;
  liveLatencyMs: number;
  activeCameraName: string;
  activeSourceType: CameraSourceType;
  cameraStatus: CameraStatus;
}

export const INITIAL_CAMERAS: CameraData[] = [
  {
    id: 'CAM-WEBCAM',
    name: 'Local Hardware Camera',
    source_type: 'hardware_webcam',
    rtsp_url: 'webcam://local-device',
    is_active: true,
    location: 'Browser video device',
    resolution: 'Awaiting camera',
    fps: 0,
    bitrate: 'Local Stream',
    device_status: 'standby',
    gpu_allocated: 'Client Browser (WebGL/CPU)',
    active_tracks: 0,
    classes: ['Person'],
    feed_url: '',
  },
  {
    id: 'DEMO-SAMPLE',
    name: 'Demo Test Frame',
    source_type: 'demo_image',
    rtsp_url: '',
    is_active: false,
    location: 'Static image, not a live camera',
    resolution: '1280 × 720',
    fps: 0,
    bitrate: 'Static Image',
    device_status: 'demo',
    gpu_allocated: 'Client Browser (COCO-SSD)',
    active_tracks: 0,
    classes: ['Person'],
    feed_url: '/assets/demo-workspace-frame.jpg',
  },
];

export interface CameraStreamProps {
  selectedCameraId?: string;
  onSelectCameraId?: (id: string) => void;
  onCamerasChange?: (cameras: CameraData[]) => void;
  sessionEvents?: ActivityEvent[];
  onEventLogged?: (event: ActivityEvent) => void;
  onTelemetrySample?: (sample: TelemetrySample, cameraName: string) => void;
  onWebcamStateChange?: (state: {
    status: CameraStatus;
    resolution: string | null;
    liveFps: number | null;
    lastFrameTime: string | null;
  }) => void;
  onApiHealthChange?: (health: BackendHealth | null, isChecking: boolean) => void;
  apiHealthCheckTrigger?: number;
  engineRetryTrigger?: number;
  onEngineSnapshot?: (snapshot: EngineDiagnosticsSnapshot) => void;
  onMetricsUpdate?: (metrics: {
    activeCameraCount: number;
    totalCameraCount: number;
    totalTracks: number;
    hasValidInference: boolean;
    liveLatencyMs: number;
    engineStatus: CVEngineStatus;
    engineLabel: string;
  }) => void;
}

export default function CameraStream({
  selectedCameraId,
  onSelectCameraId,
  onCamerasChange,
  sessionEvents,
  onEventLogged,
  onTelemetrySample,
  onWebcamStateChange,
  onApiHealthChange,
  apiHealthCheckTrigger = 0,
  engineRetryTrigger = 0,
  onEngineSnapshot,
  onMetricsUpdate,
}: CameraStreamProps) {
  const {
    confidenceThreshold,
    iouThreshold,
    activePreset,
    isDirty,
    setConfidenceThreshold,
    setIouThreshold,
    applyPreset,
    resetDefaults,
  } = useCVSettings();

  const [cameras] = useState<CameraData[]>(INITIAL_CAMERAS);
  const [selectedCam, setSelectedCam] = useState<CameraData>(INITIAL_CAMERAS[0]);
  const [cameraSearch, setCameraSearch] = useState('');
  const [isPlaying, setIsPlaying] = useState(true);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showConfidence, setShowConfidence] = useState(true);
  const [showTrackIds, setShowTrackIds] = useState(true);
  const [showSkeleton] = useState(false);
  const [showKeypoints] = useState(false);
  const [debugMode, setDebugMode] = useState(false);

  const [selectedClasses] = useState<string[]>(['Person']);
  const [isFullScreen, setIsFullScreen] = useState(false);

  const [liveFps, setLiveFps] = useState<number | null>(null);
  const [liveLatency, setLiveLatency] = useState<number>(0);
  const [hasValidInference, setHasValidInference] = useState<boolean>(false);
  const [isModelInitializing, setIsModelInitializing] = useState<boolean>(false);
  const [isModelReady, setIsModelReady] = useState<boolean>(false);
  const [cvError, setCvError] = useState<string | null>(null);
  const [engineRetryNonce, setEngineRetryNonce] = useState<number>(0);
  const [apiHealth, setApiHealth] = useState<BackendHealth | null>(null);
  const [isCheckingApi, setIsCheckingApi] = useState<boolean>(false);
  const [sourceDimensions, setSourceDimensions] = useState({ width: 0, height: 0 });
  const [renderedDimensions, setRenderedDimensions] = useState({ width: 906, height: 509 });

  const [events, setEvents] = useState<ActivityEvent[]>([]);

  const {
    cvFrame,
    detections,
    poses,
    personCount,
    trackedPersonCount,
    isStale,
    droppedFrameCount,
    receiveFrame,
    resetFrame,
  } = useCVFrame({
    activeStreamId: selectedCam.id,
    staleAfterMs: 5000,
  });

  const {
    videoRef: webcamVideoRef,
    status: cameraStatus,
    error: cameraError,
    dimensions: cameraDimensions,
    isEmbeddedIframe,
    devices: cameraDevices,
    activeDeviceId,
    startCamera,
    stopCamera,
    switchDevice,
  } = useCamera();

  const videoStageRef = useRef<HTMLDivElement>(null);
  const feedImgRef = useRef<HTMLImageElement>(null);
  const frameIdCounter = useRef<number>(1000);
  const prevPersonCountRef = useRef<number>(0);
  const inFlightRef = useRef<boolean>(false);
  const lastFrameTimestampRef = useRef<number>(0);

  const formattedLastFrameTime =
    cvFrame.timestamp > 0
      ? new Date(cvFrame.timestamp).toLocaleTimeString([], {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : null;

  // Escape exits fullscreen cleanly
  useEffect(() => {
    if (!isFullScreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsFullScreen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isFullScreen]);

  useEffect(() => {
    onCamerasChange?.(cameras);
  }, [cameras, onCamerasChange]);

  useEffect(() => {
    const res =
      cameraStatus === 'connected' && cameraDimensions
        ? `${cameraDimensions.width} × ${cameraDimensions.height}`
        : null;
    onWebcamStateChange?.({
      status: cameraStatus,
      resolution: res,
      liveFps,
      lastFrameTime: formattedLastFrameTime,
    });
  }, [
    cameraStatus,
    cameraDimensions,
    liveFps,
    formattedLastFrameTime,
    onWebcamStateChange,
  ]);

  const handleSelectCamera = useCallback(
    (cam: CameraData) => {
      if (
        selectedCam.source_type === 'hardware_webcam' &&
        cam.source_type !== 'hardware_webcam'
      ) {
        stopCamera();
      }
      resetFrame(cam.id);
      cvEngine.resetTracker(cam.id);
      prevPersonCountRef.current = 0;
      lastFrameTimestampRef.current = 0;
      setLiveFps(null);
      setLiveLatency(0);
      setHasValidInference(false);
      setCvError(null);
      setSelectedCam(cam);
      onSelectCameraId?.(cam.id);
    },
    [selectedCam.source_type, stopCamera, resetFrame, onSelectCameraId]
  );

  useEffect(() => {
    if (!selectedCameraId || selectedCameraId === selectedCam.id) return;
    const match = cameras.find((c) => c.id === selectedCameraId);
    if (match) {
      handleSelectCamera(match);
    }
  }, [selectedCameraId, selectedCam.id, cameras, handleSelectCamera]);

  useEffect(() => {
    if (!videoStageRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        const h = Math.round(entry.contentRect.height);
        if (w > 0 && h > 0) {
          setRenderedDimensions({ width: w, height: h });
        }
      }
    });
    observer.observe(videoStageRef.current);
    return () => observer.disconnect();
  }, []);

  const runApiHealthCheck = useCallback(
    async (signal?: AbortSignal) => {
      setIsCheckingApi(true);
      onApiHealthChange?.(apiHealth, true);
      try {
        const healthUrl = resolveHealthUrl(publicConfig.apiUrl);
        const res = await checkBackendHealth(healthUrl, { timeoutMs: 8000, signal });
        if (!signal?.aborted) {
          setApiHealth(res);
          onApiHealthChange?.(res, false);
        }
      } finally {
        if (!signal?.aborted) {
          setIsCheckingApi(false);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onApiHealthChange]
  );

  useEffect(() => {
    const controller = new AbortController();
    runApiHealthCheck(controller.signal);
    return () => controller.abort();
  }, [runApiHealthCheck, apiHealthCheckTrigger]);

  const handleRetryEngine = useCallback(() => {
    cvEngine.resetModel();
    resetFrame(selectedCam.id);
    prevPersonCountRef.current = 0;
    lastFrameTimestampRef.current = 0;
    setLiveFps(null);
    setLiveLatency(0);
    setHasValidInference(false);
    setIsModelReady(false);
    setCvError(null);
    setEngineRetryNonce((n) => n + 1);
  }, [resetFrame, selectedCam.id]);

  useEffect(() => {
    if (engineRetryTrigger > 0) {
      handleRetryEngine();
    }
  }, [engineRetryTrigger, handleRetryEngine]);

  useEffect(() => {
    if (selectedCam.source_type === 'hardware_webcam') {
      if (cameraStatus === 'connected' && cameraDimensions) {
        setSourceDimensions(cameraDimensions);
      } else {
        resetFrame(selectedCam.id);
        prevPersonCountRef.current = 0;
        setLiveFps(null);
        setLiveLatency(0);
        setHasValidInference(false);
        setSourceDimensions({ width: 0, height: 0 });
      }
    }
  }, [selectedCam.id, selectedCam.source_type, cameraStatus, cameraDimensions, resetFrame]);

  const engineStatus: CVEngineStatus = (() => {
    if (cvError) {
      return cvError.includes('MODEL_UNAVAILABLE')
        ? 'MODEL_UNAVAILABLE'
        : 'INFERENCE_ERROR';
    }
    if (isModelInitializing) {
      return 'INITIALIZING';
    }
    if (
      selectedCam.source_type === 'hardware_webcam' &&
      cameraStatus !== 'connected'
    ) {
      return 'CAMERA_BLOCKED';
    }
    if (isModelReady) {
      return 'READY';
    }
    return 'INITIALIZING';
  })();

  useEffect(() => {
    if (!onMetricsUpdate) return;
    const connectedCount = cameras.filter((c) => {
      if (c.source_type === 'hardware_webcam') return cameraStatus === 'connected';
      return c.device_status === 'connected';
    }).length;
    const realFeedCount = cameras.filter((c) => c.source_type !== 'demo_image').length;

    onMetricsUpdate({
      activeCameraCount: connectedCount,
      totalCameraCount: realFeedCount,
      totalTracks: hasValidInference ? trackedPersonCount : 0,
      hasValidInference,
      liveLatencyMs: hasValidInference ? liveLatency : 0,
      engineStatus,
      engineLabel: cvEngine.getEngineName(),
    });
  }, [
    cameras,
    cameraStatus,
    trackedPersonCount,
    hasValidInference,
    liveLatency,
    engineStatus,
    onMetricsUpdate,
  ]);

  useEffect(() => {
    onEngineSnapshot?.({
      cvFrame,
      droppedFrameCount,
      isStale,
      isModelReady,
      isModelInitializing,
      cvError,
      engineStatus,
      engineLabel: cvEngine.getEngineName(),
      liveFps,
      liveLatencyMs: hasValidInference ? liveLatency : 0,
      activeCameraName: selectedCam.name,
      activeSourceType: selectedCam.source_type,
      cameraStatus,
    });
  }, [
    cvFrame,
    droppedFrameCount,
    isStale,
    isModelReady,
    isModelInitializing,
    cvError,
    engineStatus,
    liveFps,
    liveLatency,
    hasValidInference,
    selectedCam.name,
    selectedCam.source_type,
    cameraStatus,
    onEngineSnapshot,
  ]);

  // Real-time Computer Vision Inference Loop
  useEffect(() => {
    const isWebcam = selectedCam.source_type === 'hardware_webcam';
    const isDemo = selectedCam.source_type === 'demo_image';

    if (!isPlaying || (isWebcam && cameraStatus !== 'connected') || (!isWebcam && !isDemo)) {
      resetFrame(selectedCam.id);
      prevPersonCountRef.current = 0;
      setLiveFps(null);
      setLiveLatency(0);
      setHasValidInference(false);
      return;
    }

    let active = true;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let consecutiveInferenceErrors = 0;

    const tick = async () => {
      if (!active) return;

      if (inFlightRef.current) {
        timerId = setTimeout(tick, 80);
        return;
      }

      const t0 = performance.now();
      const currentFrameId = ++frameIdCounter.current;

      try {
        const sourceElement = isWebcam ? webcamVideoRef.current : feedImgRef.current;
        if (!sourceElement) {
          if (active) timerId = setTimeout(tick, 150);
          return;
        }

        let srcW = 0;
        let srcH = 0;
        if (isWebcam && sourceElement instanceof HTMLVideoElement) {
          if (
            sourceElement.readyState < 2 ||
            sourceElement.videoWidth <= 0 ||
            sourceElement.videoHeight <= 0
          ) {
            if (active) timerId = setTimeout(tick, 120);
            return;
          }
          srcW = sourceElement.videoWidth;
          srcH = sourceElement.videoHeight;
        } else if (isDemo && sourceElement instanceof HTMLImageElement) {
          if (
            !sourceElement.complete ||
            sourceElement.naturalWidth <= 0 ||
            sourceElement.naturalHeight <= 0
          ) {
            if (active) timerId = setTimeout(tick, 200);
            return;
          }
          srcW = sourceElement.naturalWidth;
          srcH = sourceElement.naturalHeight;
        } else {
          return;
        }

        inFlightRef.current = true;
        if (!cvEngine.isReady()) setIsModelInitializing(true);

        const {
          detections: realDetections,
          poses: realPoses,
          model,
          device,
        } = await cvEngine.detectFrame(
          sourceElement,
          srcW,
          srcH,
          confidenceThreshold,
          selectedClasses,
          selectedCam.id
        );

        if (!active) return;

        consecutiveInferenceErrors = 0;
        setIsModelInitializing(false);
        setIsModelReady(cvEngine.isReady());

        const t1 = performance.now();
        const inferenceTime = Math.round((t1 - t0) * 10) / 10;
        const realPersonCount = realDetections.filter(
          (d) => d.class_name.toLowerCase() === 'person'
        ).length;
        const realTrackedCount = new Set(
          realDetections
            .filter(
              (d) => d.class_name.toLowerCase() === 'person' && d.track_id != null
            )
            .map((d) => d.track_id)
        ).size;

        setCvError(null);
        setHasValidInference(true);

        const nowMs = Date.now();
        const accepted = receiveFrame({
          stream_id: selectedCam.id,
          frame_id: currentFrameId,
          timestamp: nowMs,
          frame_width: srcW,
          frame_height: srcH,
          detections: realDetections,
          poses: realPoses,
          faces: [],
          person_count: realPersonCount,
          tracked_person_count: realTrackedCount,
          inference_ms: inferenceTime,
          model,
          device,
        });

        let measuredFps: number | null = null;
        if (isWebcam) {
          if (lastFrameTimestampRef.current > 0) {
            const deltaSec = (t1 - lastFrameTimestampRef.current) / 1000;
            if (deltaSec > 0) {
              measuredFps = Math.round((1 / deltaSec) * 10) / 10;
              setLiveFps(measuredFps);
            }
          }
          lastFrameTimestampRef.current = t1;
        } else {
          setLiveFps(null);
        }

        setLiveLatency(inferenceTime);

        if (accepted) {
          onTelemetrySample?.(
            {
              id: currentFrameId,
              timeLabel: new Date(nowMs).toLocaleTimeString([], {
                hour12: false,
                minute: '2-digit',
                second: '2-digit',
              }),
              latencyMs: inferenceTime,
              fps: measuredFps,
              personCount: realPersonCount,
              trackedCount: realTrackedCount,
              streamId: selectedCam.id,
            },
            selectedCam.name
          );
        }

        if (realPersonCount > 0 && prevPersonCountRef.current === 0) {
          const primaryPerson =
            realDetections.find((d) => d.class_name.toLowerCase() === 'person') ??
            realDetections[0];
          const newEvent: ActivityEvent = {
            id: `${selectedCam.id}-${currentFrameId}-${nowMs}`,
            cameraName: selectedCam.name,
            className: primaryPerson?.class_name || 'Person',
            confidence: primaryPerson?.confidence ?? 0,
            trackId: primaryPerson?.track_id ?? 1,
            timestamp: new Date(nowMs).toLocaleTimeString(),
            recordedAtMs: nowMs,
          };
          setEvents((prev) => [newEvent, ...prev.slice(0, 14)]);
          onEventLogged?.(newEvent);
        }
        prevPersonCountRef.current = realPersonCount;
      } catch (err: unknown) {
        if (!active) return;
        setIsModelInitializing(false);
        setIsModelReady(cvEngine.isReady());
        resetFrame(selectedCam.id);
        prevPersonCountRef.current = 0;
        setLiveFps(null);
        setLiveLatency(0);
        setHasValidInference(false);
        const errMessage =
          err instanceof Error ? err.message : 'CV inference unavailable';
        setCvError(errMessage);

        const isModelUnavailable =
          errMessage.includes('MODEL_UNAVAILABLE') || !cvEngine.isReady();
        consecutiveInferenceErrors += 1;
        if (isModelUnavailable || consecutiveInferenceErrors >= 3) {
          return;
        }

        if (active) {
          timerId = setTimeout(tick, 1000);
        }
        return;
      } finally {
        inFlightRef.current = false;
      }

      if (active) {
        const interval = isDemo ? 1500 : 120;
        timerId = setTimeout(tick, interval);
      }
    };

    timerId = setTimeout(tick, 60);

    return () => {
      active = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [
    isPlaying,
    selectedCam,
    cameraStatus,
    confidenceThreshold,
    iouThreshold,
    selectedClasses,
    engineRetryNonce,
    receiveFrame,
    resetFrame,
    webcamVideoRef,
    onEventLogged,
    onTelemetrySample,
  ]);

  const handleSnapshot = () => {
    try {
      const source =
        selectedCam.source_type === 'hardware_webcam'
          ? webcamVideoRef.current
          : selectedCam.source_type === 'demo_image'
          ? feedImgRef.current
          : null;
      if (!source) return;

      const canvas = document.createElement('canvas');
      if (source instanceof HTMLVideoElement) {
        if (cameraStatus !== 'connected' || !source.videoWidth || !source.videoHeight) return;
        canvas.width = source.videoWidth;
        canvas.height = source.videoHeight;
      } else {
        if (!source.naturalWidth || !source.naturalHeight) return;
        canvas.width = source.naturalWidth;
        canvas.height = source.naturalHeight;
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(source, 0, 0);
        const link = document.createElement('a');
        link.download = `sightforge_capture_${Date.now()}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      }
    } catch (err) {
      console.warn('[SIGHTFORGE] Snapshot unavailable:', err);
    }
  };

  const filteredCameras = cameras.filter(
    (c) =>
      c.name.toLowerCase().includes(cameraSearch.toLowerCase()) ||
      c.location.toLowerCase().includes(cameraSearch.toLowerCase())
  );

  const isSelectedWebcam = selectedCam.source_type === 'hardware_webcam';
  const isSelectedDemo = selectedCam.source_type === 'demo_image';
  const isInferenceActive =
    !cvError &&
    ((isSelectedWebcam && cameraStatus === 'connected') || isSelectedDemo);

  const connectedSourcesCount = cameras.filter(
    (c) => c.source_type === 'hardware_webcam' && cameraStatus === 'connected'
  ).length;

  const activeResolution =
    isSelectedDemo
      ? '1280 × 720'
      : isSelectedWebcam && cameraStatus === 'connected' && cameraDimensions
      ? `${cameraDimensions.width} × ${cameraDimensions.height}`
      : 'Not streaming';

  const toolbarStatus: { label: string; tone: StatusTone } = cvError
    ? { label: 'Inference error', tone: 'danger' }
    : isSelectedDemo
    ? { label: 'Static demo image', tone: 'info' }
    : cameraStatus === 'connected'
    ? { label: 'Live camera', tone: 'live' }
    : cameraStatus === 'requesting'
    ? { label: 'Requesting access', tone: 'warning' }
    : cameraStatus === 'denied'
    ? { label: 'Permission denied', tone: 'danger' }
    : cameraStatus === 'unavailable' || cameraStatus === 'error'
    ? { label: 'Camera error', tone: 'danger' }
    : { label: 'Camera standby', tone: 'standby' };

  const demoSource = cameras.find((c) => c.source_type === 'demo_image');
  const webcamSource = cameras.find((c) => c.source_type === 'hardware_webcam');

  return (
    <div className="space-y-5 font-sans">
      <PageHeader
        kicker="Monitoring / Video Intelligence"
        title="Live Cameras"
        description="Run real-time COCO-SSD person detection on your local browser camera or inspect the static demo frame."
        actions={
          <>
            {isSelectedWebcam && demoSource && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleSelectCamera(demoSource)}
              >
                <ImageIcon size={14} />
                <span>Use demo image</span>
              </Button>
            )}
            {isSelectedDemo && webcamSource && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleSelectCamera(webcamSource)}
              >
                <Camera size={14} />
                <span>Switch to local camera</span>
              </Button>
            )}
          </>
        }
      />

      {/* Balanced Source Rail + Graphite-Framed Video Card */}
      <div className="sf-camera-layout">
        {/* Left Source Rail */}
        <aside aria-label="Video sources" className="sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div>
              <h2 className="text-sm font-bold text-[#F4F4ED]">Video sources</h2>
              <p className="text-[11px] text-[#B4B8A5] mt-0.5">
                {cameras.length} browser-local sources
              </p>
            </div>
            <StatusBadge
              label={connectedSourcesCount > 0 ? '1 live' : 'Standby'}
              tone={connectedSourcesCount > 0 ? 'live' : 'standby'}
            />
          </div>

          <div className="p-4 space-y-3">
            <SearchInput
              value={cameraSearch}
              onChange={setCameraSearch}
              placeholder="Filter sources..."
              ariaLabel="Filter video sources"
            />

            <div className="space-y-2.5">
              {filteredCameras.map((cam) => {
                const isSelected = selectedCam.id === cam.id;
                const isWebcamCard = cam.source_type === 'hardware_webcam';
                const isDemoCard = cam.source_type === 'demo_image';

                let badgeLabel = 'Standby';
                let badgeTone: StatusTone = 'standby';

                if (isWebcamCard) {
                  if (cameraStatus === 'connected') {
                    badgeLabel = 'Connected';
                    badgeTone = 'live';
                  } else if (cameraStatus === 'requesting') {
                    badgeLabel = 'Connecting';
                    badgeTone = 'warning';
                  } else if (cameraStatus === 'denied') {
                    badgeLabel = 'Blocked';
                    badgeTone = 'danger';
                  } else if (cameraStatus === 'unavailable' || cameraStatus === 'error') {
                    badgeLabel = 'Unavailable';
                    badgeTone = 'danger';
                  }
                } else if (isDemoCard) {
                  badgeLabel = 'Demo image';
                  badgeTone = 'info';
                }

                const cardResolution =
                  isWebcamCard && cameraStatus === 'connected' && cameraDimensions
                    ? `${cameraDimensions.width} × ${cameraDimensions.height}`
                    : cam.resolution;

                const cardTimestamp =
                  isSelected && formattedLastFrameTime
                    ? formattedLastFrameTime
                    : isDemoCard
                    ? 'Static asset'
                    : 'Not streaming';

                const cardVisibleReadout =
                  isSelected && isInferenceActive && hasValidInference
                    ? `${personCount} ${personCount === 1 ? 'person' : 'people'}`
                    : isDemoCard
                    ? 'Inspect'
                    : 'Idle';

                return (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => handleSelectCamera(cam)}
                    className={`w-full text-left p-3.5 rounded-[7.2px] border transition-colors duration-150 cursor-pointer select-none ${
                      isSelected
                        ? 'border-[#D2FF00] bg-[#D2FF00]/10'
                        : 'border-[rgba(244,244,237,0.14)] bg-[#282C20] hover:border-[rgba(244,244,237,0.28)] hover:bg-[#3A402E]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-[13px] text-[#F4F4ED] truncate">
                          {cam.name}
                        </div>
                        <div className="text-[11px] text-[#DDE1D2] mt-0.5 truncate">
                          {cam.location}
                        </div>
                      </div>

                      <StatusBadge label={badgeLabel} tone={badgeTone} />
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[rgba(244,244,237,0.1)] grid grid-cols-3 gap-2 text-[11px]">
                      <div className="min-w-0">
                        <div className="text-[10px] text-[#B4B8A5]">Resolution</div>
                        <div className="font-mono tabular-nums text-[#F4F4ED] truncate mt-0.5">
                          {cardResolution}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-[#B4B8A5]">Feed state</div>
                        <div className="font-mono tabular-nums text-[#DDE1D2] truncate mt-0.5">
                          {cardTimestamp}
                        </div>
                      </div>
                      <div className="min-w-0 text-right">
                        <div className="text-[10px] text-[#B4B8A5]">Visible</div>
                        <div
                          className={`font-mono tabular-nums font-semibold truncate mt-0.5 ${
                            isSelected && isInferenceActive && hasValidInference
                              ? 'text-[#D2FF00]'
                              : 'text-[#DDE1D2]'
                          }`}
                        >
                          {cardVisibleReadout}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}

              {filteredCameras.length === 0 && (
                <div className="py-6 text-center text-xs text-[#B4B8A5]">
                  No video sources match &ldquo;{cameraSearch}&rdquo;.
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[rgba(244,244,237,0.1)] text-[11px] text-[#B4B8A5] leading-relaxed">
              Browser-local mode supports hardware webcams and the static demo image. RTSP
              network streams require an optional FastAPI backend gateway.
            </div>
          </div>
        </aside>

        {/* Right Primary Video Card + Controls */}
        <div className="space-y-4 min-w-0">
          {cvError && (
            <ErrorState
              title="Computer vision inference unavailable"
              message={cvError}
              detail={
                isSelectedWebcam && cameraStatus === 'connected'
                  ? 'Live camera preview remains active. Retry engine initialization when ready.'
                  : undefined
              }
              retryLabel="Retry CV engine"
              onRetry={handleRetryEngine}
            />
          )}

          {/* Unified Graphite Video Card */}
          <div
            className={
              isFullScreen
                ? 'fixed inset-0 z-50 bg-[#282C20] flex flex-col'
                : 'sf-video-card'
            }
          >
            {/* Top Toolbar */}
            <div className="sf-video-toolbar">
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                <span className="text-sm font-bold text-[#F4F4ED] truncate">
                  {selectedCam.name}
                </span>
                <span aria-hidden="true" className="text-[rgba(244,244,237,0.28)]">
                  ·
                </span>
                <StatusBadge label={toolbarStatus.label} tone={toolbarStatus.tone} />

                {isSelectedDemo && (
                  <span className="text-[11px] font-medium text-[#ECD06F] bg-[#ECD06F]/14 border border-[#ECD06F]/35 px-2 py-0.5 rounded-[7.2px] whitespace-nowrap">
                    DEMO IMAGE · Not a live camera
                  </span>
                )}

                {isSelectedWebcam && cameraStatus === 'connected' && (
                  <div className="flex items-center gap-1.5 pl-1">
                    {cameraDevices.length > 1 && (
                      <select
                        aria-label="Select camera device"
                        value={activeDeviceId}
                        onChange={(e) => switchDevice(e.target.value)}
                        className="min-h-[36px] px-2.5 py-1 rounded-[7.2px] border border-[rgba(244,244,237,0.16)] bg-[#282C20] text-[11px] font-medium text-[#F4F4ED] max-w-[168px] cursor-pointer"
                      >
                        {cameraDevices.map((d) => (
                          <option key={d.deviceId} value={d.deviceId}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={stopCamera}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-[7.2px] bg-[#DF6C4F]/18 hover:bg-[#DF6C4F]/28 text-[#FF9B82] border border-[#DF6C4F]/45 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <VideoOff size={13} />
                      <span>Stop camera</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Action & Overlay Controls */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsPlaying(!isPlaying)}
                  disabled={
                    engineStatus === 'MODEL_UNAVAILABLE' || engineStatus === 'INFERENCE_ERROR'
                  }
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-[7.2px] text-xs font-bold disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isPlaying
                      ? 'bg-[#282C20] hover:bg-[#3A402E] text-[#F4F4ED] border border-[rgba(244,244,237,0.16)]'
                      : 'bg-[#D2FF00] hover:bg-[#BFEA1A] text-[#282C20] border border-[#D2FF00]'
                  }`}
                >
                  {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                  <span>{isPlaying ? 'Pause' : 'Resume'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSnapshot}
                  disabled={
                    !(
                      (isSelectedWebcam && cameraStatus === 'connected') ||
                      isSelectedDemo
                    )
                  }
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-[7.2px] bg-[#282C20] hover:bg-[#3A402E] disabled:opacity-45 disabled:cursor-not-allowed text-[#DDE1D2] hover:text-[#F4F4ED] border border-[rgba(244,244,237,0.16)] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download size={13} />
                  <span>Snapshot</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAnnotations(!showAnnotations)}
                  disabled={
                    engineStatus === 'MODEL_UNAVAILABLE' || engineStatus === 'INFERENCE_ERROR'
                  }
                  aria-pressed={showAnnotations}
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-[7.2px] border text-xs disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    showAnnotations
                      ? 'bg-[#D2FF00] border-[#D2FF00] text-[#282C20] font-bold'
                      : 'bg-[#282C20] border-[rgba(244,244,237,0.16)] text-[#DDE1D2] font-medium'
                  }`}
                >
                  {showAnnotations ? <Eye size={13} /> : <EyeOff size={13} />}
                  <span>Boxes</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTrackIds(!showTrackIds)}
                  disabled={!showAnnotations}
                  aria-pressed={showTrackIds}
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-[7.2px] border text-xs disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    showTrackIds && showAnnotations
                      ? 'bg-[#D2FF00] border-[#D2FF00] text-[#282C20] font-bold'
                      : 'bg-[#282C20] border-[rgba(244,244,237,0.16)] text-[#DDE1D2] font-medium'
                  }`}
                >
                  <Hash size={13} />
                  <span>Track IDs</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDebugMode(!debugMode)}
                  aria-pressed={debugMode}
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-[7.2px] border text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    debugMode
                      ? 'bg-[#ECD06F] border-[#ECD06F] text-[#282C20] font-bold'
                      : 'bg-[#282C20] border-[rgba(244,244,237,0.16)] text-[#DDE1D2] hover:text-[#F4F4ED] font-medium'
                  }`}
                >
                  <Bug size={13} />
                  <span>Diagnostic</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsFullScreen(!isFullScreen)}
                  aria-label={isFullScreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center p-1.5 rounded-[7.2px] bg-[#282C20] border border-[rgba(244,244,237,0.16)] text-[#DDE1D2] hover:text-[#F4F4ED] hover:bg-[#3A402E] transition-colors shrink-0 cursor-pointer"
                >
                  {isFullScreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
              </div>
            </div>

            {/* Optical Video Stage (#1C1F16) */}
            <div
              ref={videoStageRef}
              className={
                isFullScreen
                  ? 'relative flex-1 bg-[#1C1F16] overflow-hidden'
                  : 'sf-video-stage'
              }
            >
              {isSelectedWebcam ? (
                <CameraPermissionView
                  videoRef={webcamVideoRef}
                  status={cameraStatus}
                  error={cameraError}
                  isEmbeddedIframe={isEmbeddedIframe}
                  devices={cameraDevices}
                  activeDeviceId={activeDeviceId}
                  onStartCamera={() => startCamera()}
                  onStopCamera={stopCamera}
                  onSwitchDevice={switchDevice}
                  onSwitchToDemo={() => {
                    if (demoSource) handleSelectCamera(demoSource);
                  }}
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  ref={feedImgRef}
                  src={selectedCam.feed_url}
                  alt="Static warehouse demo scene for local COCO-SSD person detection"
                  onLoad={(e) => {
                    const target = e.currentTarget;
                    if (target.naturalWidth && target.naturalHeight) {
                      setSourceDimensions({
                        width: target.naturalWidth,
                        height: target.naturalHeight,
                      });
                    }
                  }}
                  className="absolute inset-0 w-full h-full object-contain bg-[#1C1F16]"
                />
              )}

              {showAnnotations && isInferenceActive && sourceDimensions.width > 0 && (
                <ObjectDetectionOverlay
                  videoRef={webcamVideoRef}
                  detections={detections}
                  poses={poses}
                  sourceWidth={sourceDimensions.width}
                  sourceHeight={sourceDimensions.height}
                  objectFit="contain"
                  showLabels={showLabels}
                  showConfidence={showConfidence}
                  showTrackIds={showTrackIds}
                  showSkeleton={showSkeleton}
                  showKeypoints={showKeypoints}
                  color={CLASS_COLORS['Person'] || '#B2C73A'}
                  debugMode={debugMode}
                />
              )}
            </div>

            {/* Bottom Telemetry Strip */}
            <div className="sf-video-telemetry text-xs">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <div>
                  <span className="text-[#B4B8A5]">Visible tracks: </span>
                  <span className="font-mono tabular-nums font-semibold text-[#D2FF00]">
                    {hasValidInference ? trackedPersonCount : 'Standby'}
                  </span>
                </div>

                <div>
                  <span className="text-[#B4B8A5]">Inference: </span>
                  <span className="font-mono tabular-nums font-semibold text-[#ECD06F]">
                    {hasValidInference && liveLatency > 0 ? `${liveLatency} ms` : 'Not measured'}
                  </span>
                </div>

                <div>
                  <span className="text-[#B4B8A5]">Frame rate: </span>
                  <span className="font-mono tabular-nums font-semibold text-[#F4F4ED]">
                    {isSelectedDemo
                      ? 'Static image'
                      : isSelectedWebcam && cameraStatus === 'connected' && liveFps !== null
                      ? `${liveFps} FPS`
                      : 'Not streaming'}
                  </span>
                </div>

                <div>
                  <span className="text-[#B4B8A5]">Resolution: </span>
                  <span className="font-mono tabular-nums font-semibold text-[#F4F4ED]">
                    {activeResolution}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-mono text-[#DDE1D2]">
                <span>{cvEngine.getEngineName()}</span>
                {apiHealth && (
                  <>
                    <span aria-hidden="true" className="text-[rgba(244,244,237,0.28)]">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => runApiHealthCheck()}
                      disabled={isCheckingApi}
                      title={`${apiHealth.message}${
                        apiHealth.latencyMs !== null ? ` (${apiHealth.latencyMs} ms)` : ''
                      }. Click to re-check.`}
                      className="inline-flex items-center gap-1 text-[#B2C73A] hover:text-[#D2FF00] transition-colors cursor-pointer"
                    >
                      <RefreshCw size={11} className={isCheckingApi ? 'animate-spin' : ''} />
                      <span>
                        {isCheckingApi
                          ? 'Checking...'
                          : apiHealth.status === 'online'
                          ? apiHealth.mode === 'local-edge'
                            ? 'Local Edge API'
                            : 'Remote API Online'
                          : apiHealth.status === 'degraded'
                          ? 'API Degraded'
                          : 'Local Browser Only'}
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Below-Stage Inspection & Threshold Controls */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
            <section className="sf-panel flex flex-col justify-between overflow-hidden">
              <div>
                <div className="sf-panel__header">
                  <div className="flex items-center gap-2">
                    <Layers size={15} className="text-[#D2FF00]" />
                    <h2 className="text-sm font-bold text-[#F4F4ED]">Current frame</h2>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-[#B4B8A5]">
                    {cvFrame.frame_id > 0 ? `#${cvFrame.frame_id}` : 'Awaiting frame'}
                  </span>
                </div>

                <dl className="divide-y divide-[rgba(244,244,237,0.1)] text-xs">
                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#DDE1D2]">Persons detected</dt>
                    <dd className="font-mono tabular-nums font-bold text-sm text-[#F4F4ED]">
                      {hasValidInference ? personCount : 'Awaiting stream'}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#DDE1D2]">Visible tracks</dt>
                    <dd className="font-mono tabular-nums font-bold text-sm text-[#D2FF00]">
                      {hasValidInference ? trackedPersonCount : 'Awaiting stream'}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-start justify-between gap-4">
                    <div>
                      <dt className="text-[#DDE1D2]">Pose keypoints</dt>
                      <p className="text-[11px] text-[#B4B8A5] mt-0.5 leading-snug">
                        Browser COCO-SSD emits bounding boxes only; pose requires optional
                        Python YOLOv8-Pose.
                      </p>
                    </div>
                    <dd className="font-mono tabular-nums font-semibold text-[#B4B8A5] shrink-0">
                      {poses.length > 0 ? poses.length : 'Unavailable'}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#DDE1D2]">Frame timestamp</dt>
                    <dd className="font-mono tabular-nums text-[#F4F4ED]">
                      {formattedLastFrameTime ?? 'Idle'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="px-5 py-2.5 bg-[#2F3426] border-t border-[rgba(244,244,237,0.1)] flex items-center justify-between text-[11px] font-mono text-[#B4B8A5]">
                <span>Stream {selectedCam.id}</span>
                <span>{isStale ? 'Expired stale frame' : 'Atomic current-frame state'}</span>
              </div>
            </section>

            <section className="sf-panel flex flex-col justify-between overflow-hidden">
              <div>
                <div className="sf-panel__header">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal size={15} className="text-[#ECD06F]" />
                    <h2 className="text-sm font-bold text-[#F4F4ED]">Detection settings</h2>
                  </div>
                  <button
                    type="button"
                    onClick={resetDefaults}
                    disabled={!isDirty}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#DDE1D2] hover:text-[#D2FF00] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="p-5 space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#DDE1D2] font-medium">Profile</span>
                    <div
                      role="group"
                      aria-label="Live detection presets"
                      className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[7.2px] bg-[#282C20] border border-[rgba(244,244,237,0.16)]"
                    >
                      {CV_PRESETS.map((preset) => {
                        const active = activePreset === preset.key;
                        return (
                          <button
                            key={preset.key}
                            type="button"
                            onClick={() => applyPreset(preset.key)}
                            aria-pressed={active}
                            className={`px-2.5 py-1 rounded-[5.5px] text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-[#D2FF00] text-[#282C20]'
                                : 'text-[#DDE1D2] hover:text-[#F4F4ED] hover:bg-[#3A402E]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label htmlFor="live-confidence-slider" className="font-semibold text-[#F4F4ED]">
                        Confidence threshold
                      </label>
                      <span className="font-mono tabular-nums font-bold text-[#D2FF00]">
                        {Math.round(confidenceThreshold * 100)}%
                      </span>
                    </div>
                    <input
                      id="live-confidence-slider"
                      type="range"
                      min={MIN_THRESHOLD}
                      max={MAX_THRESHOLD}
                      step="0.05"
                      value={confidenceThreshold}
                      onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                      className="sf-range"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label htmlFor="live-iou-slider" className="font-semibold text-[#F4F4ED]">
                        IoU threshold (NMS and tracker)
                      </label>
                      <span className="font-mono tabular-nums font-bold text-[#D2FF00]">
                        {Math.round(iouThreshold * 100)}%
                      </span>
                    </div>
                    <input
                      id="live-iou-slider"
                      type="range"
                      min={MIN_THRESHOLD}
                      max={MAX_THRESHOLD}
                      step="0.05"
                      value={iouThreshold}
                      onChange={(e) => setIouThreshold(parseFloat(e.target.value))}
                      className="sf-range"
                    />
                  </div>

                  <div className="pt-2 border-t border-[rgba(244,244,237,0.1)] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLabels(!showLabels)}
                      aria-pressed={showLabels}
                      className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-[7.2px] border text-[11px] transition-colors cursor-pointer ${
                        showLabels
                          ? 'bg-[#D2FF00] border-[#D2FF00] text-[#282C20] font-bold'
                          : 'bg-[#282C20] border-[rgba(244,244,237,0.16)] text-[#DDE1D2] font-medium'
                      }`}
                    >
                      <Tag size={12} />
                      <span>Labels</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowConfidence(!showConfidence)}
                      aria-pressed={showConfidence}
                      className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-[7.2px] border text-[11px] transition-colors cursor-pointer ${
                        showConfidence
                          ? 'bg-[#D2FF00] border-[#D2FF00] text-[#282C20] font-bold'
                          : 'bg-[#282C20] border-[rgba(244,244,237,0.16)] text-[#DDE1D2] font-medium'
                      }`}
                    >
                      <Percent size={12} />
                      <span>Confidence</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="px-5 py-2.5 bg-[#2F3426] border-t border-[rgba(244,244,237,0.1)] flex items-center justify-between text-[11px] font-mono text-[#B4B8A5]">
                <span>COCO-SSD Edge</span>
                <span>Greedy IoU Tracker</span>
              </div>
            </section>
          </div>

          {debugMode && (
            <CVDebugPanel
              cvFrame={cvFrame}
              sourceDimensions={sourceDimensions}
              renderedDimensions={renderedDimensions}
              confidenceThreshold={confidenceThreshold}
              iouThreshold={iouThreshold}
              cameraName={selectedCam.name}
              onClose={() => setDebugMode(false)}
            />
          )}

          <section className="sf-panel overflow-hidden">
            <div className="sf-panel__header flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <Clock size={15} className="text-[#D2FF00]" />
                <h2 className="text-sm font-bold text-[#F4F4ED]">Recent session detections</h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-mono tabular-nums text-[#B4B8A5]">
                  {(sessionEvents ?? events).length} logged
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    downloadActivityEventsCsv(
                      sessionEvents ?? events,
                      'sightforge_session_activity'
                    )
                  }
                  disabled={(sessionEvents ?? events).length === 0}
                  aria-label="Export current session detection activity logs as CSV"
                >
                  <Download size={13} />
                  <span>Export CSV</span>
                </Button>
              </div>
            </div>

            {events.length > 0 ? (
              <div className="divide-y divide-[rgba(244,244,237,0.1)] max-h-48 overflow-y-auto custom-scroll text-xs">
                {events.map((evt) => (
                  <div
                    key={evt.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#3A402E] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-semibold text-[#D2FF00]">{evt.className}</span>
                      <span className="text-[rgba(244,244,237,0.28)]">·</span>
                      <span className="text-[11px] font-mono tabular-nums text-[#DDE1D2]">
                        Track #{evt.trackId}
                      </span>
                      <span className="hidden sm:inline text-[rgba(244,244,237,0.28)]">·</span>
                      <span className="hidden sm:inline text-[#B4B8A5] truncate">
                        {evt.cameraName}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-[#B4B8A5] shrink-0">
                      <span className="font-semibold text-[#F4F4ED]">
                        {Math.round(evt.confidence * 100)}%
                      </span>
                      <span>{evt.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-5 py-7 text-center text-xs text-[#B4B8A5]">
                No detection events recorded yet. Allow camera access or use the static demo
                image to verify inference.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
