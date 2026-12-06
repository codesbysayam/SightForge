'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  Plus,
  X,
  Download,
  Video,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Eye,
  EyeOff,
  Search,
  Clock,
  Bug,
  Scan,
  AlertTriangle,
  Radio,
  RefreshCw,
  Tag,
  Hash,
  Percent,
  RotateCcw,
  Layers,
} from 'lucide-react';
import { ObjectDetectionOverlay } from './ObjectDetectionOverlay';
import CVDebugPanel from './CVDebugPanel';
import CameraPermissionView from './CameraPermissionView';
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
import type { TelemetrySample } from './pages/AnalyticsPage';

export const CLASS_COLORS: Record<string, string> = {
  Person: '#42845A',
  Car: '#5279A4',
  Truck: '#7C3AED',
  Forklift: '#E8B900',
  Briefcase: '#555B53',
  Backpack: '#0D9488',
  Box: '#CE7186',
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
    resolution: 'Pending',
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
    location: 'Static sample image · Not live',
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

  const [cameras, setCameras] = useState<CameraData[]>(INITIAL_CAMERAS);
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
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  // Real measured telemetry & explicit engine state (never fabricated)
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

  // Local activity events preview
  const [events, setEvents] = useState<ActivityEvent[]>([]);

  // Register RTSP camera modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newCamName, setNewCamName] = useState('');
  const [newCamRtsp, setNewCamRtsp] = useState('');
  const [newCamLocation, setNewCamLocation] = useState('');
  const [rtspFormError, setRtspFormError] = useState<string | null>(null);

  // Stream-aware CV frame state with monotonic frame_id rejection and stale-frame expiry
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

  // Single source of truth for local browser hardware camera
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

  // DOM & concurrency refs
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

  // Sync camera list upstream for Fleet Grid & Overview
  useEffect(() => {
    onCamerasChange?.(cameras);
  }, [cameras, onCamerasChange]);

  // Publish webcam state upstream for Fleet Grid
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

  // Switch source: release hardware tracks, clear stale detections & errors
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

  // Allow Fleet Grid / Overview to switch selected camera cleanly
  useEffect(() => {
    if (!selectedCameraId || selectedCameraId === selectedCam.id) return;
    const match = cameras.find((c) => c.id === selectedCameraId);
    if (match) {
      handleSelectCamera(match);
    }
  }, [selectedCameraId, selectedCam.id, cameras, handleSelectCamera]);

  // Track rendered container dimensions for overlay scaling (ignore hidden 0x0 tab switches)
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

  // Check real API health endpoint on mount and on Settings/Edge Engine re-check trigger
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

  // Allow Edge Engine screen to trigger CV engine retry cleanly
  useEffect(() => {
    if (engineRetryTrigger > 0) {
      handleRetryEngine();
    }
  }, [engineRetryTrigger, handleRetryEngine]);

  // Sync actual hardware webcam dimensions when connected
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

  // Compute explicit CV engine status (local CV never marked unavailable solely because remote API is offline)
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

  // Publish truthful metrics to header & overview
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

  // Publish live engine diagnostics snapshot for the Edge Engine page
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

  // Recording timer
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    if (isRecording) {
      timer = setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      setRecordSeconds(0);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isRecording]);

  // Real-time Computer Vision Inference Loop (strict concurrency limit, stream-aware contract)
  useEffect(() => {
    const isWebcam = selectedCam.source_type === 'hardware_webcam';
    const isDemo = selectedCam.source_type === 'demo_image';
    const isRtspPending = selectedCam.source_type === 'rtsp_pending';

    if (
      !isPlaying ||
      isRtspPending ||
      (isWebcam && cameraStatus !== 'connected')
    ) {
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

  // Snapshot handler (captures from verified ready video or demo image frame)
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

  // Register RTSP camera honestly (never marks RTSP as online or substitutes a stock image)
  const handleAddCamera = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newCamName.trim();
    const trimmedRtsp = newCamRtsp.trim();

    if (!trimmedName) {
      setRtspFormError('Camera name is required.');
      return;
    }

    if (
      !trimmedRtsp ||
      (!trimmedRtsp.startsWith('rtsp://') && !trimmedRtsp.startsWith('rtsps://'))
    ) {
      setRtspFormError('Enter a valid RTSP endpoint starting with rtsp:// or rtsps://.');
      return;
    }

    setRtspFormError(null);
    const rtspIndex = cameras.filter((c) => c.source_type === 'rtsp_pending').length + 1;
    const created: CameraData = {
      id: `RTSP-${String(rtspIndex).padStart(2, '0')}`,
      name: trimmedName,
      source_type: 'rtsp_pending',
      rtsp_url: trimmedRtsp,
      is_active: false,
      location: newCamLocation.trim() || 'Configured RTSP Endpoint',
      resolution: 'Unverified',
      fps: 0,
      bitrate: '0 kbps',
      device_status: 'pending',
      gpu_allocated: 'Backend RTSP Required',
      active_tracks: 0,
      classes: ['Person'],
      feed_url: '',
    };

    setCameras((prev) => [...prev, created]);
    handleSelectCamera(created);
    setNewCamName('');
    setNewCamRtsp('');
    setNewCamLocation('');
    setIsAddModalOpen(false);
  };

  const filteredCameras = cameras.filter(
    (c) =>
      c.name.toLowerCase().includes(cameraSearch.toLowerCase()) ||
      c.location.toLowerCase().includes(cameraSearch.toLowerCase())
  );

  const isSelectedWebcam = selectedCam.source_type === 'hardware_webcam';
  const isSelectedDemo = selectedCam.source_type === 'demo_image';
  const isSelectedRtspPending = selectedCam.source_type === 'rtsp_pending';
  const isInferenceActive =
    !cvError &&
    ((isSelectedWebcam && cameraStatus === 'connected') || isSelectedDemo);

  const connectedSourcesCount = cameras.filter((c) => {
    if (c.source_type === 'hardware_webcam') return cameraStatus === 'connected';
    return c.device_status === 'connected';
  }).length;
  const realHardwareCount = cameras.filter((c) => c.source_type !== 'demo_image').length;

  const inferenceStatusReadable =
    engineStatus === 'READY'
      ? 'Ready'
      : engineStatus === 'INITIALIZING'
      ? 'Loading'
      : engineStatus === 'CAMERA_BLOCKED'
      ? 'Standby'
      : engineStatus === 'INFERENCE_ERROR'
      ? 'Error'
      : 'Unavailable';

  const inferenceStatusColor =
    engineStatus === 'READY'
      ? 'text-[#24633C]'
      : engineStatus === 'INITIALIZING'
      ? 'text-[#705500]'
      : engineStatus === 'CAMERA_BLOCKED'
      ? 'text-[#191B18]'
      : 'text-[#9B2242]';

  return (
    <div className="space-y-6 font-sans">
      {/* Editorial Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#858A81] tracking-[0.04em]">
            Monitoring / Video Intelligence
          </div>
          <h1 className="text-[30px] sm:text-[38px] font-extrabold tracking-[-0.03em] text-[#191B18] leading-[1.08]">
            Live Cameras
          </h1>
          <p className="text-sm text-[#555B53] max-w-2xl leading-relaxed">
            Inspect live browser camera streams and local static test media with real-time
            COCO-SSD detection and zero-ghost frame state.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setRtspFormError(null);
              setIsAddModalOpen(true);
            }}
            className="sf-button sf-button--primary"
          >
            <Plus size={15} />
            <span>Add camera source</span>
          </button>
        </div>
      </div>

      {/* Operational Summary Strip (Single-Elevation Architectural Grid) */}
      <section
        aria-label="Operational summary"
        className="sf-panel grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 sm:divide-x divide-[#EAECE5] overflow-hidden"
      >
        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Connected sources</div>
          <div className="sf-kpi-lg text-[30px] sm:text-[34px] text-[#191B18]">
            {connectedSourcesCount}/{realHardwareCount}
          </div>
          <div className="text-[11px] text-[#858A81]">
            {connectedSourcesCount > 0 ? 'Hardware camera streaming' : 'Hardware on standby'}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Active streams</div>
          <div className="sf-kpi-lg text-[30px] sm:text-[34px] text-[#191B18]">
            {isSelectedWebcam && cameraStatus === 'connected' ? '1' : '0'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#858A81]">
            {isSelectedWebcam && cameraStatus === 'connected' && cameraDimensions
              ? `${cameraDimensions.width} × ${cameraDimensions.height}`
              : isSelectedDemo
              ? 'Static demo selected'
              : 'No live video active'}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Current visible tracks</div>
          <div className="sf-kpi-lg text-[30px] sm:text-[34px] text-[#191B18]">
            {hasValidInference ? trackedPersonCount : '--'}
          </div>
          <div className="text-[11px] text-[#858A81]">
            {hasValidInference
              ? `${personCount} ${personCount === 1 ? 'person' : 'people'} in latest frame`
              : 'Cleared when idle'}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#555B53]">Inference status</div>
          <div className={`sf-kpi-lg text-[26px] sm:text-[30px] ${inferenceStatusColor}`}>
            {inferenceStatusReadable}
          </div>
          <div className="text-[11px] font-mono text-[#858A81] truncate">
            {cvFrame.device !== 'none'
              ? `${cvEngine.getEngineName()} · ${cvFrame.device.toUpperCase()}`
              : `${cvEngine.getEngineName()} · Local`}
          </div>
        </div>
      </section>

      {/* Main Asymmetric Live Cameras Workspace */}
      <div className="live-workspace">
        {/* Left Column: Video Sources Panel */}
        <aside aria-label="Video sources" className="sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div>
              <h2 className="text-sm font-bold text-[#191B18]">Video sources</h2>
              <p className="text-[11px] text-[#858A81] mt-0.5">
                {cameras.length} configured {cameras.length === 1 ? 'source' : 'sources'}
              </p>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#555B53]">
              {connectedSourcesCount} live
            </span>
          </div>

          <div className="p-4 space-y-3">
            {/* Search Input */}
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#858A81]"
              />
              <input
                type="text"
                placeholder="Filter sources..."
                value={cameraSearch}
                onChange={(e) => setCameraSearch(e.target.value)}
                className="w-full min-h-[38px] pl-9 pr-3 py-2 rounded-[10px] bg-[#F5F5F0] border border-[#DFE1D9] text-xs text-[#191B18] placeholder-[#858A81] focus:bg-white focus:border-[#E8B900] transition-colors"
              />
            </div>

            {/* Camera Source Cards */}
            <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-0.5 custom-scroll">
              {filteredCameras.map((cam) => {
                const isSelected = selectedCam.id === cam.id;
                const isWebcamCard = cam.source_type === 'hardware_webcam';
                const isDemoCard = cam.source_type === 'demo_image';
                const isRtspCard = cam.source_type === 'rtsp_pending';

                let statusLabel = 'Standby';
                let statusColor = 'text-[#555B53]';
                let isLiveStream = false;

                if (isWebcamCard) {
                  if (cameraStatus === 'connected') {
                    statusLabel = 'Connected';
                    statusColor = 'text-[#24633C]';
                    isLiveStream = true;
                  } else if (cameraStatus === 'requesting') {
                    statusLabel = 'Connecting';
                    statusColor = 'text-[#705500]';
                  } else if (cameraStatus === 'denied') {
                    statusLabel = 'Permission required';
                    statusColor = 'text-[#9B2242]';
                  } else if (cameraStatus === 'unavailable' || cameraStatus === 'error') {
                    statusLabel = 'Error';
                    statusColor = 'text-[#9B2242]';
                  } else {
                    statusLabel = 'Standby';
                    statusColor = 'text-[#555B53]';
                  }
                } else if (isDemoCard) {
                  statusLabel = 'Static demo';
                  statusColor = 'text-[#2B527A]';
                } else if (isRtspCard) {
                  statusLabel = 'Backend pending';
                  statusColor = 'text-[#705500]';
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
                    : 'No frame yet';

                const cardPersonReadout =
                  isSelected && isInferenceActive && hasValidInference
                    ? `${personCount} ${personCount === 1 ? 'person' : 'people'}`
                    : '--';

                return (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => handleSelectCamera(cam)}
                    className={`w-full text-left p-3.5 rounded-[12px] border transition-all duration-150 cursor-pointer select-none ${
                      isSelected
                        ? 'border-[#E8B900] bg-[#FFF4C7]/45 shadow-xs'
                        : 'border-[#DFE1D9] bg-white hover:border-[#C8CCC1] hover:bg-[#F5F5F0]/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-[13px] text-[#191B18] truncate">
                          {cam.name}
                        </div>
                        <div className="text-[11px] text-[#555B53] mt-0.5 truncate">
                          {cam.location}
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold shrink-0 whitespace-nowrap ${statusColor}`}
                      >
                        {isLiveStream && (
                          <span
                            aria-hidden="true"
                            className="w-1.5 h-1.5 rounded-full bg-[#42845A]"
                          />
                        )}
                        {statusLabel}
                      </span>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#DFE1D9]/65 grid grid-cols-3 gap-2 text-[11px]">
                      <div className="min-w-0">
                        <div className="text-[10px] text-[#858A81]">Resolution</div>
                        <div className="font-mono tabular-nums text-[#191B18] truncate mt-0.5">
                          {cardResolution}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-[#858A81]">Last frame</div>
                        <div className="font-mono tabular-nums text-[#555B53] truncate mt-0.5">
                          {cardTimestamp}
                        </div>
                      </div>
                      <div className="min-w-0 text-right">
                        <div className="text-[10px] text-[#858A81]">Visible</div>
                        <div className="font-mono tabular-nums font-semibold text-[#24633C] truncate mt-0.5">
                          {cardPersonReadout}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}

              {filteredCameras.length === 0 && (
                <div className="py-8 text-center text-xs text-[#858A81]">
                  No video sources match &ldquo;{cameraSearch}&rdquo;.
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-[#EAECE5]">
              <button
                type="button"
                onClick={() => {
                  setRtspFormError(null);
                  setIsAddModalOpen(true);
                }}
                className="w-full sf-button sf-button--ghost justify-start px-2.5 text-xs text-[#555B53] hover:text-[#191B18]"
              >
                <Plus size={14} />
                <span>Add RTSP camera source</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Right Column: Viewport + Action Bar + Structured Two-Panel Inspection */}
        <div className="space-y-5 min-w-0">
          {/* CV Model / Inference Error Banner */}
          {cvError && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[14px] bg-[#FBECEF] border border-[#CE7186]/50 text-xs text-[#7D1A35]"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle size={16} className="shrink-0 mt-0.5 text-[#CE7186]" />
                <div className="space-y-0.5 min-w-0">
                  <div className="font-semibold text-[#191B18]">
                    Computer vision inference unavailable
                  </div>
                  <p className="text-[11px] leading-relaxed break-words">{cvError}</p>
                  {isSelectedWebcam && cameraStatus === 'connected' && (
                    <p className="text-[11px] text-[#7D1A35]/85">
                      Live camera preview remains active. Retry engine initialization when
                      ready.
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={handleRetryEngine}
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-[10px] bg-[#9B2242] hover:bg-[#7F1B36] text-white font-semibold text-xs shrink-0 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw size={13} />
                <span>Retry CV engine</span>
              </button>
            </div>
          )}

          {/* Main 16:9 Studio Camera Viewport */}
          <div
            ref={videoStageRef}
            className={
              isFullScreen
                ? 'fixed inset-0 z-50 bg-[#171A17] overflow-hidden'
                : 'camera-viewport'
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
                  const demo = cameras.find((c) => c.source_type === 'demo_image');
                  if (demo) handleSelectCamera(demo);
                }}
              />
            ) : isSelectedDemo ? (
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
                className="absolute inset-0 w-full h-full object-contain bg-[#171A17]"
              />
            ) : (
              <div className="absolute inset-0 z-20 camera-standby-grid flex flex-col items-center justify-center p-6 text-center text-white gap-3.5">
                <div className="w-12 h-12 rounded-full bg-[#E8B900]/15 border border-[#E8B900]/40 flex items-center justify-center text-[#E8B900]">
                  <Radio size={20} />
                </div>
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold tracking-[0.06em] text-[#E8B900]">
                    Backend ingestion required
                  </div>
                  <h2 className="text-base font-bold text-white">
                    RTSP stream pending server gateway
                  </h2>
                </div>
                <p className="text-xs text-white/75 max-w-md leading-relaxed">
                  Endpoint <span className="font-mono text-[#F5CC2E]">{selectedCam.rtsp_url}</span>{' '}
                  is registered in standby. Browsers cannot decode RTSP directly; connect the
                  optional SIGHTFORGE FastAPI gateway to ingest network cameras.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const webcam = cameras.find((c) => c.source_type === 'hardware_webcam');
                    if (webcam) handleSelectCamera(webcam);
                  }}
                  className="sf-button sf-button--primary mt-1"
                >
                  Switch to local camera
                </button>
              </div>
            )}

            {/* Computer Vision Object Detection Canvas Overlay */}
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
                color={CLASS_COLORS['Person'] || '#42845A'}
                debugMode={debugMode}
              />
            )}

            {/* Refined Compact Floating Viewport Top HUD */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-30">
              <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-[10px] bg-[#171A17]/86 backdrop-blur-sm border border-white/14 text-white text-xs max-w-[85%] truncate">
                <span className="font-semibold text-white truncate">{selectedCam.name}</span>
                <span className="text-white/30">·</span>

                {cvError ? (
                  <span className="font-mono text-[11px] font-semibold text-[#F2A7B7]">
                    {engineStatus}
                  </span>
                ) : isSelectedRtspPending ? (
                  <span className="font-mono text-[11px] font-semibold text-[#F5CC2E]">
                    RTSP pending
                  </span>
                ) : isSelectedWebcam && cameraStatus !== 'connected' ? (
                  <span className="font-mono text-[11px] font-medium text-white/75">
                    {cameraStatus === 'requesting'
                      ? 'Requesting access'
                      : cameraStatus === 'denied'
                      ? 'Permission denied'
                      : cameraStatus === 'unavailable'
                      ? 'Unavailable'
                      : cameraStatus === 'error'
                      ? 'Error'
                      : 'Standby'}
                  </span>
                ) : (
                  <div className="flex items-center gap-2 font-mono tabular-nums text-[11px]">
                    <span
                      className={`font-semibold ${
                        isSelectedDemo ? 'text-[#93C5FD]' : 'text-[#86EFAC]'
                      }`}
                    >
                      {isSelectedDemo ? 'STATIC DEMO' : 'LIVE'}
                    </span>
                    <span className="text-white/30">·</span>
                    <span className="text-[#F5CC2E]">
                      {!isModelReady || isModelInitializing
                        ? 'Loading model...'
                        : hasValidInference
                        ? personCount === 0
                          ? '0 people'
                          : `${personCount} ${personCount === 1 ? 'person' : 'people'}`
                        : 'Model ready'}
                    </span>
                    <span className="hidden sm:inline text-white/30">·</span>
                    <span className="hidden sm:inline text-white/85">
                      {hasValidInference
                        ? `${trackedPersonCount} ${trackedPersonCount === 1 ? 'track' : 'tracks'}`
                        : 'Tracks --'}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => setIsFullScreen(!isFullScreen)}
                  className="p-2 rounded-[10px] bg-[#171A17]/86 backdrop-blur-sm border border-white/14 text-white/90 hover:text-white hover:bg-black/80 transition-colors cursor-pointer"
                  aria-label={isFullScreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                >
                  {isFullScreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
              </div>
            </div>

            {/* Subtle Bottom-Left Measured Telemetry Bar */}
            <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none z-30 text-[11px] font-mono tabular-nums text-white/90">
              <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-[10px] bg-[#171A17]/86 backdrop-blur-sm border border-white/14">
                <span>
                  {isSelectedDemo
                    ? 'DEMO · 1280×720'
                    : isSelectedWebcam && cameraStatus === 'connected' && liveFps !== null
                    ? `FPS ${liveFps}`
                    : 'FPS --'}
                </span>
                <span className="text-white/25">|</span>
                <span>
                  {hasValidInference && liveLatency > 0 ? `${liveLatency} ms` : '-- ms'}
                </span>
                {apiHealth && (
                  <>
                    <span className="hidden sm:inline text-white/25">|</span>
                    <button
                      type="button"
                      onClick={() => runApiHealthCheck()}
                      disabled={isCheckingApi}
                      title={`${apiHealth.message}${
                        apiHealth.latencyMs !== null ? ` (${apiHealth.latencyMs} ms)` : ''
                      } — Click to re-check`}
                      className="pointer-events-auto hidden sm:inline text-white/80 hover:text-white transition-colors cursor-pointer"
                    >
                      {isCheckingApi
                        ? 'Checking...'
                        : apiHealth.status === 'online'
                        ? apiHealth.mode === 'local-edge'
                          ? 'Local source'
                          : 'API online'
                        : apiHealth.status === 'degraded'
                        ? 'API degraded'
                        : 'Local only'}
                    </button>
                  </>
                )}
              </div>

              {isRecording && (
                <span className="px-2.5 py-1.5 rounded-[10px] bg-[#9B2242] text-white font-semibold">
                  REC {recordSeconds}s
                </span>
              )}
            </div>
          </div>

          {/* Refined Viewport Action & Overlay Toolbar */}
          <div className="sf-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                disabled={
                  engineStatus === 'MODEL_UNAVAILABLE' || engineStatus === 'INFERENCE_ERROR'
                }
                className={`min-h-[36px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-[9px] font-semibold disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer ${
                  isPlaying
                    ? 'bg-[#F0F1EB] hover:bg-[#E9EBE3] text-[#191B18]'
                    : 'bg-[#42845A] hover:bg-[#356F4A] text-white'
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
                className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] bg-white hover:bg-[#F5F5F0] disabled:opacity-45 disabled:cursor-not-allowed text-[#555B53] hover:text-[#191B18] border border-[#DFE1D9] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download size={13} />
                <span>Snapshot</span>
              </button>

              <button
                type="button"
                onClick={() => setIsRecording(!isRecording)}
                disabled={!isSelectedWebcam || cameraStatus !== 'connected'}
                className={`min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] border disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer ${
                  isRecording
                    ? 'bg-[#FBECEF] text-[#9B2242] border-[#CE7186]/50'
                    : 'bg-white hover:bg-[#F5F5F0] text-[#555B53] hover:text-[#191B18] border-[#DFE1D9]'
                }`}
              >
                <Video size={13} />
                <span>{isRecording ? 'Stop Rec' : 'Record'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowAnnotations(!showAnnotations)}
                disabled={
                  engineStatus === 'MODEL_UNAVAILABLE' || engineStatus === 'INFERENCE_ERROR'
                }
                aria-pressed={showAnnotations}
                className={`min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] border text-xs font-medium disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer ${
                  showAnnotations
                    ? 'bg-[#FFF4C7]/65 border-[#E8B900]/75 text-[#191B18] font-semibold'
                    : 'bg-white border-[#DFE1D9] text-[#555B53]'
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
                className={`min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] border text-xs font-medium disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer ${
                  showTrackIds && showAnnotations
                    ? 'bg-[#FFF4C7]/65 border-[#E8B900]/75 text-[#191B18] font-semibold'
                    : 'bg-white border-[#DFE1D9] text-[#555B53]'
                }`}
              >
                <Hash size={13} />
                <span>Track IDs</span>
              </button>

              <span
                title="Browser COCO-SSD outputs person bounding boxes only. Connect the optional Python YOLOv8-Pose backend for 17 anatomical keypoints."
                className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] text-[#858A81] select-none"
              >
                <Scan size={13} />
                <span>Pose: Backend YOLOv8</span>
              </span>

              <button
                type="button"
                onClick={() => setDebugMode(!debugMode)}
                aria-pressed={debugMode}
                className={`min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  debugMode
                    ? 'bg-[#EAF4E9] border-[#42845A]/60 text-[#24633C] font-semibold'
                    : 'bg-white border-[#DFE1D9] text-[#555B53] hover:text-[#191B18]'
                }`}
              >
                <Bug size={13} />
                <span>Diagnostic</span>
              </button>
            </div>
          </div>

          {/* Structured Two-Column Below-Viewport Inspection Panel */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
            {/* Panel 1: Current Frame Readout */}
            <section className="sf-panel flex flex-col justify-between overflow-hidden">
              <div>
                <div className="sf-panel__header">
                  <div className="flex items-center gap-2">
                    <Layers size={15} className="text-[#42845A]" />
                    <h2 className="text-sm font-bold text-[#191B18]">Current frame</h2>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-[#858A81]">
                    {cvFrame.frame_id > 0 ? `#${cvFrame.frame_id}` : 'Awaiting frame'}
                  </span>
                </div>

                <dl className="divide-y divide-[#EAECE5] text-xs">
                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#555B53]">Persons detected</dt>
                    <dd className="font-mono tabular-nums font-bold text-sm text-[#191B18]">
                      {hasValidInference ? personCount : '--'}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#555B53]">Visible tracks</dt>
                    <dd className="font-mono tabular-nums font-bold text-sm text-[#24633C]">
                      {hasValidInference ? trackedPersonCount : '--'}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-start justify-between gap-4">
                    <div>
                      <dt className="text-[#555B53]">Pose results</dt>
                      <p className="text-[11px] text-[#858A81] mt-0.5 leading-snug">
                        Browser COCO-SSD detects bounding boxes; connect Python YOLOv8-Pose for
                        keypoints.
                      </p>
                    </div>
                    <dd className="font-mono tabular-nums font-semibold text-[#858A81] shrink-0">
                      {poses.length}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#555B53]">Inference duration</dt>
                    <dd className="font-mono tabular-nums font-semibold text-[#2B527A]">
                      {hasValidInference && liveLatency > 0 ? `${liveLatency} ms` : '-- ms'}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-[#555B53]">Frame timestamp</dt>
                    <dd className="font-mono tabular-nums text-[#191B18]">
                      {formattedLastFrameTime ?? 'Idle'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="px-5 py-3 bg-[#F5F5F0]/70 border-t border-[#EAECE5] flex items-center justify-between text-[11px] font-mono text-[#555B53]">
                <span>Stream {selectedCam.id}</span>
                <span>{isStale ? 'Expired stale frame' : 'Atomic current-frame state'}</span>
              </div>
            </section>

            {/* Panel 2: Live Detection Settings (Synced via CVSettingsContext) */}
            <section className="sf-panel flex flex-col justify-between overflow-hidden">
              <div>
                <div className="sf-panel__header">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal size={15} className="text-[#705500]" />
                    <h2 className="text-sm font-bold text-[#191B18]">Detection settings</h2>
                  </div>
                  <button
                    type="button"
                    onClick={resetDefaults}
                    disabled={!isDirty}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#555B53] hover:text-[#191B18] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="p-5 space-y-5 text-xs">
                  {/* Profile Preset Segmented Bar */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#555B53] font-medium">Profile</span>
                    <div
                      role="group"
                      aria-label="Live detection presets"
                      className="inline-flex items-center gap-1 p-1 rounded-[9px] bg-[#F0F1EB] border border-[#DFE1D9]"
                    >
                      {CV_PRESETS.map((preset) => {
                        const active = activePreset === preset.key;
                        return (
                          <button
                            key={preset.key}
                            type="button"
                            onClick={() => applyPreset(preset.key)}
                            aria-pressed={active}
                            className={`px-2.5 py-1 rounded-[6px] text-[11px] font-medium transition-all cursor-pointer ${
                              active
                                ? 'bg-white text-[#191B18] font-semibold shadow-2xs'
                                : 'text-[#555B53] hover:text-[#191B18]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Confidence Slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <label htmlFor="live-confidence-slider" className="font-semibold text-[#191B18]">
                        Confidence threshold
                      </label>
                      <span className="font-mono tabular-nums font-bold text-[#191B18]">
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

                  {/* IoU Slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <label htmlFor="live-iou-slider" className="font-semibold text-[#191B18]">
                        IoU threshold (NMS &amp; tracker)
                      </label>
                      <span className="font-mono tabular-nums font-bold text-[#191B18]">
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

                  {/* Overlay Display Switches */}
                  <div className="pt-2 border-t border-[#EAECE5] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLabels(!showLabels)}
                      aria-pressed={showLabels}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border text-[11px] font-medium transition-colors cursor-pointer ${
                        showLabels
                          ? 'bg-[#FFF4C7]/60 border-[#E8B900]/70 text-[#191B18]'
                          : 'bg-[#F5F5F0] border-[#DFE1D9] text-[#555B53]'
                      }`}
                    >
                      <Tag size={12} />
                      <span>Labels</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowConfidence(!showConfidence)}
                      aria-pressed={showConfidence}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border text-[11px] font-medium transition-colors cursor-pointer ${
                        showConfidence
                          ? 'bg-[#FFF4C7]/60 border-[#E8B900]/70 text-[#191B18]'
                          : 'bg-[#F5F5F0] border-[#DFE1D9] text-[#555B53]'
                      }`}
                    >
                      <Percent size={12} />
                      <span>Confidence</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3 bg-[#F5F5F0]/70 border-t border-[#EAECE5] flex items-center justify-between text-[11px] font-mono text-[#555B53]">
                <span>COCO-SSD Edge</span>
                <span>Greedy IoU Tracker</span>
              </div>
            </section>
          </div>

          {/* Live Debug Panel */}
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

          {/* Recent Detection Events Ledger */}
          <section className="sf-panel overflow-hidden">
            <div className="sf-panel__header">
              <div className="flex items-center gap-2">
                <Clock size={15} className="text-[#42845A]" />
                <h2 className="text-sm font-bold text-[#191B18]">Recent session detections</h2>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[#858A81]">
                {events.length} logged
              </span>
            </div>

            {events.length > 0 ? (
              <div className="divide-y divide-[#EAECE5] max-h-52 overflow-y-auto custom-scroll text-xs">
                {events.map((evt) => (
                  <div
                    key={evt.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F5F5F0]/60 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-semibold text-[#24633C]">{evt.className}</span>
                      <span className="text-[#C8CCC1]">·</span>
                      <span className="text-[11px] font-mono tabular-nums text-[#555B53]">
                        Track #{evt.trackId}
                      </span>
                      <span className="hidden sm:inline text-[#C8CCC1]">·</span>
                      <span className="hidden sm:inline text-[#555B53] truncate">
                        {evt.cameraName}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-[#555B53] shrink-0">
                      <span className="font-semibold text-[#191B18]">
                        {Math.round(evt.confidence * 100)}%
                      </span>
                      <span>{evt.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-5 py-8 text-center text-xs text-[#858A81]">
                No detection events recorded yet. Enable your local camera or inspect the static
                demo frame to verify real inference.
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Register Camera Source Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171A17]/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-[18px] bg-white border border-[#DFE1D9] shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAECE5]">
              <div>
                <h2 className="text-sm font-bold text-[#191B18]">Add camera source</h2>
                <p className="text-[11px] text-[#858A81] mt-0.5">
                  Register an RTSP network stream endpoint
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-[8px] text-[#555B53] hover:text-[#191B18] hover:bg-[#F0F1EB] cursor-pointer"
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleAddCamera} className="p-5 space-y-4 text-xs">
              <p className="text-[11px] text-[#555B53] bg-[#F5F5F0] border border-[#DFE1D9] rounded-[10px] p-3 leading-relaxed">
                Local browser webcams and the static demo frame are ready immediately. RTSP
                network endpoints are registered in pending state until the optional FastAPI
                RTSP gateway is connected.
              </p>
              {rtspFormError && (
                <p role="alert" className="text-[11px] text-[#9B2242] font-medium">
                  {rtspFormError}
                </p>
              )}
              <div>
                <label
                  htmlFor="add-cam-name"
                  className="block font-semibold text-[#191B18] mb-1.5"
                >
                  Camera name
                </label>
                <input
                  id="add-cam-name"
                  type="text"
                  required
                  value={newCamName}
                  onChange={(e) => setNewCamName(e.target.value)}
                  placeholder="e.g., Loading Dock Gate 2"
                  className="w-full min-h-[40px] px-3 py-2 rounded-[10px] border border-[#DFE1D9] bg-[#F5F5F0] text-[#191B18] focus:border-[#E8B900] focus:bg-white"
                />
              </div>
              <div>
                <label
                  htmlFor="add-cam-rtsp"
                  className="block font-semibold text-[#191B18] mb-1.5"
                >
                  RTSP endpoint
                </label>
                <input
                  id="add-cam-rtsp"
                  type="text"
                  required
                  value={newCamRtsp}
                  onChange={(e) => setNewCamRtsp(e.target.value)}
                  placeholder="rtsp://192.168.10.55:554/stream1"
                  className="w-full min-h-[40px] px-3 py-2 rounded-[10px] border border-[#DFE1D9] bg-[#F5F5F0] text-[#191B18] font-mono focus:border-[#E8B900] focus:bg-white"
                />
              </div>
              <div>
                <label
                  htmlFor="add-cam-location"
                  className="block font-semibold text-[#191B18] mb-1.5"
                >
                  Location / zone
                </label>
                <input
                  id="add-cam-location"
                  type="text"
                  value={newCamLocation}
                  onChange={(e) => setNewCamLocation(e.target.value)}
                  placeholder="e.g., East Perimeter"
                  className="w-full min-h-[40px] px-3 py-2 rounded-[10px] border border-[#DFE1D9] bg-[#F5F5F0] text-[#191B18] focus:border-[#E8B900] focus:bg-white"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EAECE5]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="sf-button sf-button--secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="sf-button sf-button--primary">
                  Register endpoint
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
