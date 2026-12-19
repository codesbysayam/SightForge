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
  SelectField,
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
import {
  downloadActivityEventsCsv,
  downloadTelemetryAndLogsCsv,
} from '../utils/csvExport';
import type { TelemetrySample } from './pages/AnalyticsPage';

export const CLASS_COLORS: Record<string, string> = {
  Person: '#38BDF8',
  Car: '#60A5FA',
  Truck: '#F59E0B',
  Forklift: '#3B82F6',
  Briefcase: '#CBD5E1',
  Backpack: '#818CF8',
  Box: '#F43F5E',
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
  telemetrySamples?: TelemetrySample[];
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
  telemetrySamples,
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
  const [statusFilter, setStatusFilter] = useState<'all' | 'live' | 'standby'>('all');
  const [detectionFilter, setDetectionFilter] = useState<
    'all' | 'active' | 'none' | 'multi'
  >('all');
  const [isPlaying, setIsPlaying] = useState(true);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showConfidence, setShowConfidence] = useState(true);
  const [showTrackIds, setShowTrackIds] = useState(true);
  const [showSkeleton] = useState(false);
  const [showKeypoints] = useState(false);
  const [debugMode, setDebugMode] = useState(false);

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
  const apiHealthRef = useRef<BackendHealth | null>(null);
  const healthInFlightRef = useRef<boolean>(false);
  const lastHealthCheckAtRef = useRef<number>(0);
  const healthAbortRef = useRef<AbortController | null>(null);
  const healthAttemptRef = useRef<number>(0);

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
      const now = Date.now();
      const prevCheckAt = lastHealthCheckAtRef.current;
      const isInitialCheck = prevCheckAt === 0;
      const elapsed = now - prevCheckAt;

      if (healthInFlightRef.current) {
        return;
      }
      if (!isInitialCheck && elapsed < 2000) {
        return;
      }

      const attemptId = ++healthAttemptRef.current;
      healthInFlightRef.current = true;
      lastHealthCheckAtRef.current = now;

      let localController: AbortController | null = null;
      let activeSignal = signal;
      if (!activeSignal) {
        healthAbortRef.current?.abort();
        localController = new AbortController();
        healthAbortRef.current = localController;
        activeSignal = localController.signal;
      }

      setIsCheckingApi(true);
      onApiHealthChange?.(apiHealthRef.current, true);
      try {
        const healthUrl = resolveHealthUrl(publicConfig.apiUrl);
        const res = await checkBackendHealth(healthUrl, {
          timeoutMs: 8000,
          signal: activeSignal,
        });
        if (!activeSignal.aborted && healthAttemptRef.current === attemptId) {
          apiHealthRef.current = res;
          setApiHealth(res);
          onApiHealthChange?.(res, false);
        }
      } finally {
        if (healthAttemptRef.current === attemptId) {
          healthInFlightRef.current = false;
          if (!activeSignal.aborted) {
            setIsCheckingApi(false);
          } else if (apiHealthRef.current === null && prevCheckAt === 0) {
            lastHealthCheckAtRef.current = 0;
          }
        }
        if (localController && healthAbortRef.current === localController) {
          healthAbortRef.current = null;
        }
      }
    },
    [onApiHealthChange]
  );

  useEffect(() => {
    const controller = new AbortController();
    runApiHealthCheck(controller.signal);
    return () => {
      controller.abort();
      if (apiHealthRef.current === null) {
        healthInFlightRef.current = false;
        lastHealthCheckAtRef.current = 0;
      }
    };
  }, [runApiHealthCheck, apiHealthCheckTrigger]);

  useEffect(() => {
    return () => {
      healthAbortRef.current?.abort();
      healthAbortRef.current = null;
    };
  }, []);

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

  useEffect(() => {
    if (selectedCam.source_type !== 'hardware_webcam' || cameraStatus !== 'connected') {
      return;
    }
    const videoEl = webcamVideoRef.current;
    if (!videoEl) return;

    const syncVideoDims = () => {
      if (videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
        setSourceDimensions((prev) =>
          prev.width === videoEl.videoWidth && prev.height === videoEl.videoHeight
            ? prev
            : { width: videoEl.videoWidth, height: videoEl.videoHeight }
        );
      }
    };

    videoEl.addEventListener('resize', syncVideoDims);
    videoEl.addEventListener('loadedmetadata', syncVideoDims);
    syncVideoDims();

    return () => {
      videoEl.removeEventListener('resize', syncVideoDims);
      videoEl.removeEventListener('loadedmetadata', syncVideoDims);
    };
  }, [selectedCam.source_type, cameraStatus, webcamVideoRef]);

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
          detections: rawDetections,
          poses: realPoses,
          model,
          device,
        } = await cvEngine.detectFrame(
          sourceElement,
          srcW,
          srcH,
          confidenceThreshold,
          ['Person'],
          selectedCam.id,
          true
        );

        if (!active) return;

        consecutiveInferenceErrors = 0;
        setIsModelInitializing(false);
        setIsModelReady(cvEngine.isReady());

        const t1 = performance.now();
        const inferenceTime = Math.round((t1 - t0) * 10) / 10;
        const personDetections = rawDetections.filter(
          (d) =>
            d.class_name.trim().toLowerCase() === 'person' &&
            Number.isFinite(d.confidence)
        );
        const realPersonCount = personDetections.length;
        const realTrackedCount = new Set(
          personDetections
            .filter((d) => d.track_id != null && Number.isFinite(Number(d.track_id)))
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
          detections: personDetections,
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
          const primaryPerson = personDetections[0];
          const newEvent: ActivityEvent = {
            id: `${selectedCam.id}-${currentFrameId}-${nowMs}`,
            cameraName: selectedCam.name,
            className: 'Person',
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
        const interval = isDemo
          ? prevPersonCountRef.current > 0
            ? 1500
            : 120
          : 120;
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

  const isSelectedWebcam = selectedCam.source_type === 'hardware_webcam';
  const isSelectedDemo = selectedCam.source_type === 'demo_image';
  const isInferenceActive =
    !cvError &&
    ((isSelectedWebcam && cameraStatus === 'connected') || isSelectedDemo);

  const getCameraActiveState = (cam: CameraData): 'live' | 'standby' => {
    if (cam.source_type === 'hardware_webcam') {
      return cameraStatus === 'connected' ? 'live' : 'standby';
    }
    return cam.is_active && cam.device_status === 'connected' ? 'live' : 'standby';
  };

  const getCameraDetectionCount = (cam: CameraData): number => {
    if (cam.id === selectedCam.id && isInferenceActive && hasValidInference) {
      return personCount;
    }
    return cam.active_tracks;
  };

  const filteredCameras = cameras.filter((c) => {
    const query = cameraSearch.trim().toLowerCase();
    const matchesQuery =
      !query ||
      c.name.toLowerCase().includes(query) ||
      c.location.toLowerCase().includes(query);
    if (!matchesQuery) return false;

    const feedStatus = getCameraActiveState(c);
    if (statusFilter !== 'all' && feedStatus !== statusFilter) {
      return false;
    }

    const count = getCameraDetectionCount(c);
    if (detectionFilter === 'active' && count <= 0) return false;
    if (detectionFilter === 'none' && count !== 0) return false;
    if (detectionFilter === 'multi' && count < 2) return false;

    return true;
  });

  const hasActiveSourceFilters =
    cameraSearch.trim().length > 0 ||
    statusFilter !== 'all' ||
    detectionFilter !== 'all';

  const exportableEvents = sessionEvents ?? events;
  const exportableSamples = telemetrySamples ?? [];
  const hasCombinedExportData =
    exportableEvents.length > 0 || exportableSamples.length > 0;

  const connectedSourcesCount = cameras.filter(
    (c) => c.source_type === 'hardware_webcam' && cameraStatus === 'connected'
  ).length;

  const activeResolution =
    isSelectedDemo
      ? '1280 × 720'
      : isSelectedWebcam && cameraStatus === 'connected'
      ? sourceDimensions.width > 0 && sourceDimensions.height > 0
        ? `${sourceDimensions.width} × ${sourceDimensions.height}`
        : cameraDimensions
        ? `${cameraDimensions.width} × ${cameraDimensions.height}`
        : 'Negotiating...'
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
        kicker="01 · Live Cameras · Monitoring"
        title="Live Cameras"
        accentText="real-time."
        description="Run real-time COCO-SSD person detection on your local browser camera or inspect the static demo frame."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                downloadTelemetryAndLogsCsv(
                  exportableSamples,
                  exportableEvents,
                  'sightforge_telemetry_logs'
                )
              }
              disabled={!hasCombinedExportData}
              aria-label="Export real-time detection telemetry and logs as CSV"
            >
              <Download size={14} />
              <span>Export telemetry CSV</span>
            </Button>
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

      {/* Balanced Source Rail + Slate Video Card */}
      <div className="sf-camera-layout">
        {/* Left Source Rail */}
        <aside aria-label="Video sources" className="sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div>
              <h2 className="text-sm font-bold text-[#F8FAFC]">Video sources</h2>
              <p className="text-[11px] text-[#94A3B8] mt-0.5">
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

            <div className="space-y-2">
              <div
                role="group"
                aria-label="Filter camera feeds by active status"
                className="grid grid-cols-3 gap-1 p-1 rounded-[8px] bg-[#131925] border border-[rgba(226,232,240,0.14)]"
              >
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'live', label: 'Live' },
                    { key: 'standby', label: 'Standby' },
                  ] as const
                ).map((option) => {
                  const active = statusFilter === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStatusFilter(option.key)}
                      className={`px-2 py-1 rounded-[6px] text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#3B82F6] text-white'
                          : 'text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#1E2738]'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <SelectField
                  aria-label="Filter camera feeds by detection count"
                  value={detectionFilter}
                  onChange={(e) =>
                    setDetectionFilter(
                      e.target.value as 'all' | 'active' | 'none' | 'multi'
                    )
                  }
                  className="text-[11px] min-h-[34px] py-1"
                >
                  <option value="all">Detections: Any count</option>
                  <option value="active">Detections: 1+ people</option>
                  <option value="multi">Detections: 2+ people</option>
                  <option value="none">Detections: 0 (clear)</option>
                </SelectField>
                {hasActiveSourceFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setCameraSearch('');
                      setStatusFilter('all');
                      setDetectionFilter('all');
                    }}
                    className="text-[11px] font-semibold text-[#38BDF8] hover:text-[#93C5FD] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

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
                  isWebcamCard && cameraStatus === 'connected'
                    ? sourceDimensions.width > 0 && sourceDimensions.height > 0
                      ? `${sourceDimensions.width} × ${sourceDimensions.height}`
                      : cameraDimensions
                      ? `${cameraDimensions.width} × ${cameraDimensions.height}`
                      : cam.resolution
                    : cam.resolution;

                const cardTimestamp =
                  isSelected && formattedLastFrameTime
                    ? formattedLastFrameTime
                    : isWebcamCard && cameraStatus === 'connected'
                    ? 'Warming up...'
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
                    className={`w-full text-left p-3.5 rounded-[8px] border transition-colors duration-150 cursor-pointer select-none ${
                      isSelected
                        ? 'border-[#3B82F6] bg-[#3B82F6]/12'
                        : 'border-[rgba(226,232,240,0.14)] bg-[#131925] hover:border-[rgba(226,232,240,0.26)] hover:bg-[#1E2738]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-[13px] text-[#F8FAFC] truncate">
                          {cam.name}
                        </div>
                        <div className="text-[11px] text-[#CBD5E1] mt-0.5 truncate">
                          {cam.location}
                        </div>
                      </div>

                      <StatusBadge label={badgeLabel} tone={badgeTone} />
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[rgba(226,232,240,0.08)] grid grid-cols-3 gap-2 text-[11px]">
                      <div className="min-w-0">
                        <div className="text-[10px] text-[#94A3B8]">Resolution</div>
                        <div className="font-mono tabular-nums text-[#F8FAFC] truncate mt-0.5">
                          {cardResolution}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-[#94A3B8]">Feed state</div>
                        <div className="font-mono tabular-nums text-[#CBD5E1] truncate mt-0.5">
                          {cardTimestamp}
                        </div>
                      </div>
                      <div className="min-w-0 text-right">
                        <div className="text-[10px] text-[#94A3B8]">Visible</div>
                        <div
                          className={`font-mono tabular-nums font-semibold truncate mt-0.5 ${
                            isSelected && isInferenceActive && hasValidInference
                              ? 'text-[#38BDF8]'
                              : 'text-[#CBD5E1]'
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
                <div className="py-6 text-center text-xs text-[#94A3B8] space-y-2">
                  <p>
                    {cameraSearch.trim()
                      ? `No video sources match "${cameraSearch}".`
                      : 'No video sources match the selected status or detection filters.'}
                  </p>
                  {hasActiveSourceFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setCameraSearch('');
                        setStatusFilter('all');
                        setDetectionFilter('all');
                      }}
                      className="text-[#38BDF8] hover:text-[#93C5FD] font-semibold cursor-pointer"
                    >
                      Reset source filters
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[rgba(226,232,240,0.08)] text-[11px] text-[#94A3B8] leading-relaxed">
              Browser-local mode supports hardware webcams and the static demo image. RTSP
              network streams require an optional Python backend gateway.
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

          {/* Unified Slate Video Card */}
          <div
            className={
              isFullScreen
                ? 'fixed inset-0 z-50 bg-[#0F141E] flex flex-col'
                : 'sf-video-card'
            }
          >
            {/* Top Toolbar */}
            <div className="sf-video-toolbar">
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                <span className="text-sm font-bold text-[#F8FAFC] truncate">
                  {selectedCam.name}
                </span>
                <span aria-hidden="true" className="text-[rgba(226,232,240,0.28)]">
                  ·
                </span>
                <StatusBadge label={toolbarStatus.label} tone={toolbarStatus.tone} />

                {isSelectedDemo && (
                  <span className="text-[11px] font-medium text-[#F59E0B] bg-[#F59E0B]/14 border border-[#F59E0B]/35 px-2 py-0.5 rounded-[6px] whitespace-nowrap">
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
                        className="min-h-[36px] px-2.5 py-1 rounded-[8px] border border-[rgba(226,232,240,0.16)] bg-[#131925] text-[11px] font-medium text-[#F8FAFC] max-w-[168px] cursor-pointer"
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
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-[8px] bg-[#F43F5E]/15 hover:bg-[#F43F5E]/25 text-[#FDA4AF] border border-[#F43F5E]/40 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] text-xs font-semibold disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isPlaying
                      ? 'bg-[#131925] hover:bg-[#1E2738] text-[#F8FAFC] border border-[rgba(226,232,240,0.16)]'
                      : 'bg-[#3B82F6] hover:bg-[#2563EB] text-white border border-[#3B82F6]'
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
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] bg-[#131925] hover:bg-[#1E2738] disabled:opacity-45 disabled:cursor-not-allowed text-[#CBD5E1] hover:text-[#F8FAFC] border border-[rgba(226,232,240,0.16)] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] border text-xs disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    showAnnotations
                      ? 'bg-[#3B82F6] border-[#3B82F6] text-white font-semibold'
                      : 'bg-[#131925] border-[rgba(226,232,240,0.16)] text-[#CBD5E1] font-medium'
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
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] border text-xs disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    showTrackIds && showAnnotations
                      ? 'bg-[#3B82F6] border-[#3B82F6] text-white font-semibold'
                      : 'bg-[#131925] border-[rgba(226,232,240,0.16)] text-[#CBD5E1] font-medium'
                  }`}
                >
                  <Hash size={13} />
                  <span>Track IDs</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDebugMode(!debugMode)}
                  aria-pressed={debugMode}
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] border text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    debugMode
                      ? 'bg-[#F59E0B] border-[#F59E0B] text-[#090D14] font-bold'
                      : 'bg-[#131925] border-[rgba(226,232,240,0.16)] text-[#CBD5E1] hover:text-[#F8FAFC] font-medium'
                  }`}
                >
                  <Bug size={13} />
                  <span>Diagnostic</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsFullScreen(!isFullScreen)}
                  aria-label={isFullScreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center p-1.5 rounded-[8px] bg-[#131925] border border-[rgba(226,232,240,0.16)] text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#1E2738] transition-colors shrink-0 cursor-pointer"
                >
                  {isFullScreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
              </div>
            </div>

            {/* Optical Video Stage (#090D14) */}
            <div
              ref={videoStageRef}
              className={
                isFullScreen
                  ? 'relative flex-1 bg-[#090D14] overflow-hidden'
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
                  className="sf-media-crisp absolute inset-0 w-full h-full object-contain bg-[#090D14]"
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
                  personOnly
                  color={CLASS_COLORS['Person'] || '#38BDF8'}
                  debugMode={debugMode}
                />
              )}
            </div>

            {/* Bottom Telemetry Strip */}
            <div className="sf-video-telemetry text-xs">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <div>
                  <span className="text-[#94A3B8]">Visible tracks: </span>
                  <span className="font-mono tabular-nums font-semibold text-[#38BDF8]">
                    {hasValidInference ? trackedPersonCount : 'Standby'}
                  </span>
                </div>

                <div>
                  <span className="text-[#94A3B8]">Inference: </span>
                  <span className="font-mono tabular-nums font-semibold text-[#F59E0B]">
                    {hasValidInference && liveLatency > 0 ? `${liveLatency} ms` : 'Not measured'}
                  </span>
                </div>

                <div>
                  <span className="text-[#94A3B8]">Frame rate: </span>
                  <span className="font-mono tabular-nums font-semibold text-[#F8FAFC]">
                    {isSelectedDemo
                      ? 'Static image'
                      : isSelectedWebcam && cameraStatus === 'connected'
                      ? liveFps !== null
                        ? `${liveFps} FPS`
                        : isModelInitializing
                        ? 'Warming up...'
                        : 'Starting...'
                      : 'Not streaming'}
                  </span>
                </div>

                <div>
                  <span className="text-[#94A3B8]">Resolution: </span>
                  <span className="font-mono tabular-nums font-semibold text-[#F8FAFC]">
                    {activeResolution}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-mono text-[#CBD5E1]">
                <span>{cvEngine.getEngineName()}</span>
                {apiHealth && (
                  <>
                    <span aria-hidden="true" className="text-[rgba(226,232,240,0.28)]">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => runApiHealthCheck()}
                      disabled={isCheckingApi}
                      title={`${apiHealth.message}${
                        apiHealth.latencyMs !== null ? ` (${apiHealth.latencyMs} ms)` : ''
                      }. Click to re-check.`}
                      className="inline-flex items-center gap-1 text-[#38BDF8] hover:text-[#93C5FD] transition-colors cursor-pointer"
                    >
                      <RefreshCw size={11} className={isCheckingApi ? 'animate-spin' : ''} />
                      <span>
                        {isCheckingApi
                          ? 'Checking...'
                          : apiHealth.status === 'online'
                          ? apiHealth.mode === 'local-edge'
                            ? 'Local Edge Node'
                            : 'Remote Node Online'
                          : apiHealth.status === 'degraded'
                          ? 'Node Degraded'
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
                    <Layers size={15} className="text-[#38BDF8]" />
                    <h2 className="text-sm font-bold text-[#F8FAFC]">Current frame</h2>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-[#94A3B8]">
                    {cvFrame.frame_id > 0 ? `#${cvFrame.frame_id}` : 'Awaiting frame'}
                  </span>
                </div>

                <dl className="divide-y divide-[rgba(226,232,240,0.08)] text-xs">
                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#CBD5E1]">Persons detected</dt>
                    <dd className="font-mono tabular-nums font-bold text-sm text-[#F8FAFC]">
                      {hasValidInference ? personCount : 'Awaiting stream'}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#CBD5E1]">Visible tracks</dt>
                    <dd className="font-mono tabular-nums font-bold text-sm text-[#38BDF8]">
                      {hasValidInference ? trackedPersonCount : 'Awaiting stream'}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-start justify-between gap-4">
                    <div>
                      <dt className="text-[#CBD5E1]">Pose keypoints</dt>
                      <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                        Browser COCO-SSD emits bounding boxes only; pose requires optional
                        Python YOLOv8-Pose.
                      </p>
                    </div>
                    <dd className="font-mono tabular-nums font-semibold text-[#94A3B8] shrink-0">
                      {poses.length > 0 ? poses.length : 'Unavailable'}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#CBD5E1]">Frame timestamp</dt>
                    <dd className="font-mono tabular-nums text-[#F8FAFC]">
                      {formattedLastFrameTime ?? 'Idle'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="px-5 py-2.5 bg-[#131925] border-t border-[rgba(226,232,240,0.08)] flex items-center justify-between text-[11px] font-mono text-[#94A3B8]">
                <span>Stream {selectedCam.id}</span>
                <span>{isStale ? 'Expired stale frame' : 'Atomic current-frame state'}</span>
              </div>
            </section>

            <section className="sf-panel flex flex-col justify-between overflow-hidden">
              <div>
                <div className="sf-panel__header">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal size={15} className="text-[#F59E0B]" />
                    <h2 className="text-sm font-bold text-[#F8FAFC]">Detection settings</h2>
                  </div>
                  <button
                    type="button"
                    onClick={resetDefaults}
                    disabled={!isDirty}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#CBD5E1] hover:text-[#38BDF8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="p-5 space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#CBD5E1] font-medium">Profile</span>
                    <div
                      role="group"
                      aria-label="Live detection presets"
                      className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[8px] bg-[#131925] border border-[rgba(226,232,240,0.14)]"
                    >
                      {CV_PRESETS.map((preset) => {
                        const active = activePreset === preset.key;
                        return (
                          <button
                            key={preset.key}
                            type="button"
                            onClick={() => applyPreset(preset.key)}
                            aria-pressed={active}
                            className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-[#3B82F6] text-white'
                                : 'text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#1E2738]'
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
                      <label htmlFor="live-confidence-slider" className="font-semibold text-[#F8FAFC]">
                        Confidence threshold
                      </label>
                      <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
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
                      <label htmlFor="live-iou-slider" className="font-semibold text-[#F8FAFC]">
                        IoU threshold (NMS and tracker)
                      </label>
                      <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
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

                  <div className="pt-2 border-t border-[rgba(226,232,240,0.08)] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLabels(!showLabels)}
                      aria-pressed={showLabels}
                      className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-[8px] border text-[11px] transition-colors cursor-pointer ${
                        showLabels
                          ? 'bg-[#3B82F6] border-[#3B82F6] text-white font-semibold'
                          : 'bg-[#131925] border-[rgba(226,232,240,0.14)] text-[#CBD5E1] font-medium'
                      }`}
                    >
                      <Tag size={12} />
                      <span>Labels</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowConfidence(!showConfidence)}
                      aria-pressed={showConfidence}
                      className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-[8px] border text-[11px] transition-colors cursor-pointer ${
                        showConfidence
                          ? 'bg-[#3B82F6] border-[#3B82F6] text-white font-semibold'
                          : 'bg-[#131925] border-[rgba(226,232,240,0.14)] text-[#CBD5E1] font-medium'
                      }`}
                    >
                      <Percent size={12} />
                      <span>Confidence</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="px-5 py-2.5 bg-[#131925] border-t border-[rgba(226,232,240,0.08)] flex items-center justify-between text-[11px] font-mono text-[#94A3B8]">
                <span>COCO-SSD Edge (Person-Only)</span>
                <span>Velocity IoU Tracker</span>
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
                <Clock size={15} className="text-[#38BDF8]" />
                <h2 className="text-sm font-bold text-[#F8FAFC]">Recent session detections</h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-mono tabular-nums text-[#94A3B8]">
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
              <div className="divide-y divide-[rgba(226,232,240,0.08)] max-h-48 overflow-y-auto custom-scroll text-xs">
                {events.map((evt) => (
                  <div
                    key={evt.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#1E2738] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-semibold text-[#38BDF8]">{evt.className}</span>
                      <span className="text-[rgba(226,232,240,0.28)]">·</span>
                      <span className="text-[11px] font-mono tabular-nums text-[#CBD5E1]">
                        Track #{evt.trackId}
                      </span>
                      <span className="hidden sm:inline text-[rgba(226,232,240,0.28)]">·</span>
                      <span className="hidden sm:inline text-[#94A3B8] truncate">
                        {evt.cameraName}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-[#94A3B8] shrink-0">
                      <span className="font-semibold text-[#F8FAFC]">
                        {Math.round(evt.confidence * 100)}%
                      </span>
                      <span>{evt.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-5 py-7 text-center text-xs text-[#94A3B8]">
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
