'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Camera,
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
} from 'lucide-react';
import { ObjectDetectionOverlay } from './ObjectDetectionOverlay';
import CVDebugPanel from './CVDebugPanel';
import CameraPermissionView from './CameraPermissionView';
import { useCVFrame } from '../hooks/useCVFrame';
import { useCamera } from '../hooks/useCamera';
import { cvEngine, type CVEngineStatus } from '../utils/cvEngine';
import { publicConfig } from '../config/env';
import {
  checkBackendHealth,
  resolveHealthUrl,
  type BackendHealth,
} from '../lib/api/health';

export const CLASS_COLORS: Record<string, string> = {
  Person: '#3F8F5B',
  Car: '#4D78A8',
  Truck: '#7C3AED',
  Forklift: '#E7B900',
  Briefcase: '#555B55',
  Backpack: '#0D9488',
  Box: '#D96B83',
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
}

const INITIAL_CAMERAS: CameraData[] = [
  {
    id: 'CAM-WEBCAM',
    name: 'Local Hardware Camera',
    source_type: 'hardware_webcam',
    rtsp_url: 'webcam://local-device',
    is_active: true,
    location: 'Workstation Browser Video Device',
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
    name: 'Demo Test Frame (Static Sample)',
    source_type: 'demo_image',
    rtsp_url: '',
    is_active: false,
    location: 'Static Test Image — Not a Live Camera',
    resolution: '1280x853',
    fps: 0,
    bitrate: 'Static Image',
    device_status: 'demo',
    gpu_allocated: 'Client Browser (COCO-SSD)',
    active_tracks: 0,
    classes: ['Person'],
    feed_url:
      'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1280&q=80',
  },
];

export default function CameraStream({
  onSelectCameraId,
  onMetricsUpdate,
}: {
  onSelectCameraId?: (id: string) => void;
  onMetricsUpdate?: (metrics: {
    activeCameraCount: number;
    totalCameraCount: number;
    totalTracks: number;
    hasValidInference: boolean;
    liveLatencyMs: number;
    engineStatus: CVEngineStatus;
    engineLabel: string;
  }) => void;
}) {
  const {
    cvFrame,
    detections,
    poses,
    personCount,
    trackedPersonCount,
    receiveFrame,
    resetFrame,
  } = useCVFrame();

  const [cameras, setCameras] = useState<CameraData[]>(INITIAL_CAMERAS);
  const [selectedCam, setSelectedCam] = useState<CameraData>(INITIAL_CAMERAS[0]);
  const [cameraSearch, setCameraSearch] = useState('');
  const [isPlaying, setIsPlaying] = useState(true);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [showLabels] = useState(true);
  const [showConfidence] = useState(true);
  const [showTrackIds] = useState(true);
  const [showSkeleton] = useState(false);
  const [showKeypoints] = useState(false);
  const [debugMode, setDebugMode] = useState(false);

  // Detection & tracker controls initialized from validated public config
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(publicConfig.confidence);
  const [iouThreshold, setIouThreshold] = useState<number>(publicConfig.iouThreshold);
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

  // Activity events log
  const [events, setEvents] = useState<ActivityEvent[]>([]);

  // Register RTSP camera modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newCamName, setNewCamName] = useState('');
  const [newCamRtsp, setNewCamRtsp] = useState('');
  const [newCamLocation, setNewCamLocation] = useState('');
  const [rtspFormError, setRtspFormError] = useState<string | null>(null);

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

  // Track rendered container dimensions for overlay scaling
  useEffect(() => {
    if (!videoStageRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setRenderedDimensions({
          width: Math.round(entry.contentRect.width),
          height: Math.round(entry.contentRect.height),
        });
      }
    });
    observer.observe(videoStageRef.current);
    return () => observer.disconnect();
  }, []);

  const runApiHealthCheck = useCallback(async (signal?: AbortSignal) => {
    setIsCheckingApi(true);
    try {
      const healthUrl = resolveHealthUrl(publicConfig.apiUrl);
      const res = await checkBackendHealth(healthUrl, { timeoutMs: 8000, signal });
      if (!signal?.aborted) {
        setApiHealth(res);
      }
    } finally {
      if (!signal?.aborted) {
        setIsCheckingApi(false);
      }
    }
  }, []);

  // Check real API health endpoint on mount (non-blocking)
  useEffect(() => {
    const controller = new AbortController();
    runApiHealthCheck(controller.signal);
    return () => controller.abort();
  }, [runApiHealthCheck]);

  const handleRetryEngine = useCallback(() => {
    cvEngine.resetModel();
    resetFrame();
    prevPersonCountRef.current = 0;
    lastFrameTimestampRef.current = 0;
    setLiveFps(null);
    setLiveLatency(0);
    setHasValidInference(false);
    setIsModelReady(false);
    setCvError(null);
    setEngineRetryNonce((n) => n + 1);
  }, [resetFrame]);

  // Switch source: release hardware tracks, clear stale detections & errors
  const handleSelectCamera = (cam: CameraData) => {
    if (selectedCam.source_type === 'hardware_webcam' && cam.source_type !== 'hardware_webcam') {
      stopCamera();
    }
    resetFrame();
    cvEngine.resetTracker();
    prevPersonCountRef.current = 0;
    lastFrameTimestampRef.current = 0;
    setLiveFps(null);
    setLiveLatency(0);
    setHasValidInference(false);
    setCvError(null);
    setSelectedCam(cam);
    if (onSelectCameraId) onSelectCameraId(cam.id);
  };

  // Sync client greedy IoU tracker match threshold
  useEffect(() => {
    cvEngine.setMatchThreshold(iouThreshold);
  }, [iouThreshold]);

  // Sync actual hardware webcam dimensions when connected
  useEffect(() => {
    if (selectedCam.source_type === 'hardware_webcam') {
      if (cameraStatus === 'connected' && cameraDimensions) {
        setSourceDimensions(cameraDimensions);
      } else {
        resetFrame();
        prevPersonCountRef.current = 0;
        setLiveFps(null);
        setLiveLatency(0);
        setHasValidInference(false);
        setSourceDimensions({ width: 0, height: 0 });
      }
    }
  }, [selectedCam.source_type, cameraStatus, cameraDimensions, resetFrame]);

  // Compute explicit CV engine status (keeping camera errors distinct from model failures)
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

  // Publish truthful metrics to header (only count actually connected hardware cameras)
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

  // Real-time Computer Vision Inference Loop (strict concurrency limit, honest error propagation)
  useEffect(() => {
    const isWebcam = selectedCam.source_type === 'hardware_webcam';
    const isDemo = selectedCam.source_type === 'demo_image';
    const isRtspPending = selectedCam.source_type === 'rtsp_pending';

    if (
      !isPlaying ||
      isRtspPending ||
      (isWebcam && cameraStatus !== 'connected')
    ) {
      resetFrame();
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

      // Never run a second inference while a previous frame is still processing
      if (inFlightRef.current) {
        timerId = setTimeout(tick, 80);
        return;
      }

      const t0 = performance.now();
      const currentFrameId = ++frameIdCounter.current;

      try {
        if (isWebcam) {
          const video = webcamVideoRef.current;
          if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
            if (active) timerId = setTimeout(tick, 120);
            return;
          }

          inFlightRef.current = true;
          if (!cvEngine.isReady()) setIsModelInitializing(true);
          const srcW = video.videoWidth;
          const srcH = video.videoHeight;

          const { detections: realDetections, poses: realPoses } = await cvEngine.detectFrame(
            video,
            srcW,
            srcH,
            confidenceThreshold,
            selectedClasses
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
            realDetections.filter((d) => d.track_id != null).map((d) => d.track_id)
          ).size;

          setCvError(null);
          setHasValidInference(true);
          receiveFrame({
            frame_id: currentFrameId,
            timestamp: Date.now(),
            frame_width: srcW,
            frame_height: srcH,
            detections: realDetections,
            poses: realPoses,
            faces: [],
            person_count: realPersonCount,
            tracked_person_count: realTrackedCount,
            inference_ms: inferenceTime,
          });

          if (lastFrameTimestampRef.current > 0) {
            const deltaSec = (t1 - lastFrameTimestampRef.current) / 1000;
            if (deltaSec > 0) {
              setLiveFps(Math.round((1 / deltaSec) * 10) / 10);
            }
          }
          lastFrameTimestampRef.current = t1;
          setLiveLatency(inferenceTime);

          if (realPersonCount > 0 && prevPersonCountRef.current === 0) {
            setEvents((prev) => [
              {
                id: String(Date.now()),
                cameraName: selectedCam.name,
                className: realDetections[0]?.class_name || 'Person',
                confidence: realDetections[0]?.confidence ?? 0,
                trackId: realDetections[0]?.track_id ?? 1,
                timestamp: new Date().toLocaleTimeString(),
              },
              ...prev.slice(0, 9),
            ]);
          }
          prevPersonCountRef.current = realPersonCount;
        } else if (isDemo) {
          const img = feedImgRef.current;
          if (!img || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
            if (active) timerId = setTimeout(tick, 200);
            return;
          }

          inFlightRef.current = true;
          if (!cvEngine.isReady()) setIsModelInitializing(true);
          const srcW = img.naturalWidth;
          const srcH = img.naturalHeight;

          const { detections: realDetections, poses: realPoses } = await cvEngine.detectFrame(
            img,
            srcW,
            srcH,
            confidenceThreshold,
            selectedClasses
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
            realDetections.filter((d) => d.track_id != null).map((d) => d.track_id)
          ).size;

          setCvError(null);
          setHasValidInference(true);
          receiveFrame({
            frame_id: currentFrameId,
            timestamp: Date.now(),
            frame_width: srcW,
            frame_height: srcH,
            detections: realDetections,
            poses: realPoses,
            faces: [],
            person_count: realPersonCount,
            tracked_person_count: realTrackedCount,
            inference_ms: inferenceTime,
          });

          setLiveFps(null);
          setLiveLatency(inferenceTime);
          prevPersonCountRef.current = realPersonCount;
        }
      } catch (err: unknown) {
        if (!active) return;
        setIsModelInitializing(false);
        setIsModelReady(cvEngine.isReady());
        resetFrame();
        prevPersonCountRef.current = 0;
        setLiveFps(null);
        setLiveLatency(0);
        setHasValidInference(false);
        const errMessage =
          err instanceof Error ? err.message : 'CV inference unavailable';
        setCvError(errMessage);

        // Halt automatic retries when the model or JS chunk is unavailable so the browser
        // never spams failed chunk imports in a tight loop; user can retry explicitly.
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
  ]);

  // Snapshot handler (only captures from a verified ready video or image frame)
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

    if (!trimmedRtsp || (!trimmedRtsp.startsWith('rtsp://') && !trimmedRtsp.startsWith('rtsps://'))) {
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

  return (
    <div className="space-y-6 font-sans">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#D9DCD5]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1B1D1A]">
            Live Cameras
          </h1>
          <p className="text-sm text-[#555B55] mt-0.5">
            Real-time browser object detection (COCO-SSD) with user-controlled camera permissions and honest stream status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setRtspFormError(null);
              setIsAddModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E7B900] hover:bg-[#D4A800] text-[#111310] font-semibold text-xs transition-colors shadow-xs cursor-pointer"
          >
            <Plus size={15} />
            <span>Add RTSP Endpoint</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Camera Sources Selector */}
        <div className="lg:col-span-4 space-y-3">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#747A73]" />
            <input
              type="text"
              placeholder="Search cameras or sources..."
              value={cameraSearch}
              onChange={(e) => setCameraSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-white border border-[#D9DCD5] text-xs text-[#1B1D1A] placeholder-[#747A73] focus:border-[#E7B900] focus:ring-1 focus:ring-[#E7B900] transition-colors"
            />
          </div>

          <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1 custom-scroll">
            {filteredCameras.map((cam) => {
              const isSelected = selectedCam.id === cam.id;
              const isWebcamCard = cam.source_type === 'hardware_webcam';
              const isDemoCard = cam.source_type === 'demo_image';
              const isRtspCard = cam.source_type === 'rtsp_pending';

              let statusLabel = 'Awaiting Config';
              let statusClass = 'bg-[#F2F3EF] text-[#555B55]';

              if (isWebcamCard) {
                if (cameraStatus === 'connected') {
                  statusLabel = 'Hardware Connected';
                  statusClass = 'bg-[#EEF8F0] text-[#3F8F5B]';
                } else if (cameraStatus === 'requesting') {
                  statusLabel = 'Requesting Access';
                  statusClass = 'bg-[#FFF9E8] text-[#B08A00]';
                } else if (cameraStatus === 'denied') {
                  statusLabel = 'Permission Denied';
                  statusClass = 'bg-[#FFF0F3] text-[#D96B83]';
                } else if (cameraStatus === 'unavailable' || cameraStatus === 'error') {
                  statusLabel = 'Unavailable';
                  statusClass = 'bg-[#FFF0F3] text-[#D96B83]';
                } else {
                  statusLabel = 'Disconnected';
                  statusClass = 'bg-[#F2F3EF] text-[#555B55]';
                }
              } else if (isDemoCard) {
                statusLabel = 'Demo Image';
                statusClass = 'bg-[#EEF4FB] text-[#4D78A8]';
              } else if (isRtspCard) {
                statusLabel = 'RTSP Pending';
                statusClass = 'bg-[#FFF9E8] text-[#9A7400]';
              }

              const cardResolution =
                isWebcamCard && cameraStatus === 'connected' && cameraDimensions
                  ? `${cameraDimensions.width}x${cameraDimensions.height}`
                  : cam.resolution;

              return (
                <div
                  key={cam.id}
                  onClick={() => handleSelectCamera(cam)}
                  className={`p-3.5 rounded-lg border transition-all cursor-pointer select-none bg-white ${
                    isSelected
                      ? 'border-[#E7B900] bg-[#FFF9E8] shadow-[0_2px_8px_rgba(231,185,0,0.12)]'
                      : 'border-[#D9DCD5] hover:border-[#C4C9C1] hover:bg-[#F7F7F3]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#1B1D1A] truncate">
                        {cam.name}
                      </div>
                      <div className="text-xs text-[#747A73] mt-0.5 truncate">
                        {cam.location}
                      </div>
                    </div>

                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${statusClass}`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-[#D9DCD5]/60 flex items-center justify-between text-[11px] text-[#555B55]">
                    <span className="font-mono">{cardResolution}</span>
                    <span>
                      {isWebcamCard && cameraStatus === 'connected'
                        ? liveFps !== null
                          ? `${liveFps} FPS`
                          : 'FPS: --'
                        : isDemoCard
                        ? 'DEMO (Static)'
                        : 'No stream'}
                    </span>
                    <span className="font-medium text-[#3F8F5B]">
                      {isSelected && isInferenceActive && hasValidInference
                        ? `${trackedPersonCount} ${trackedPersonCount === 1 ? 'track' : 'tracks'}`
                        : '--'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Live Viewport + Controls + Diagnostics */}
        <div className="lg:col-span-8 space-y-4">
          {/* CV Model / Inference Error Banner (Never disguised as 0 detections) */}
          {cvError && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FFF0F3] border border-[#D96B83]/45 text-xs text-[#8A1F38]"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle size={16} className="shrink-0 mt-0.5 text-[#D96B83]" />
                <div className="space-y-0.5 min-w-0">
                  <div className="font-semibold">Computer Vision Inference Unavailable</div>
                  <p className="text-[11px] leading-relaxed break-words">{cvError}</p>
                  {isSelectedWebcam && cameraStatus === 'connected' && (
                    <p className="text-[11px] text-[#6B2133]/90">
                      Live camera preview remains active. Retry engine initialization when ready.
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={handleRetryEngine}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9F1239] hover:bg-[#881337] text-white font-semibold text-xs shrink-0 transition-colors cursor-pointer"
              >
                <RefreshCw size={13} />
                <span>Retry CV Engine</span>
              </button>
            </div>
          )}

          {/* Main 16:9 Live Video Stage */}
          <div
            ref={videoStageRef}
            className={`relative w-full rounded-xl overflow-hidden bg-[#181818] border border-[#C4C9C1] shadow-[0_4px_16px_rgba(0,0,0,0.06)] ${
              isFullScreen ? 'fixed inset-0 z-50 rounded-none' : 'aspect-video'
            }`}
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
                alt={selectedCam.name}
                crossOrigin="anonymous"
                referrerPolicy="no-referrer"
                onLoad={(e) => {
                  const target = e.currentTarget;
                  if (target.naturalWidth && target.naturalHeight) {
                    setSourceDimensions({
                      width: target.naturalWidth,
                      height: target.naturalHeight,
                    });
                  }
                }}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center bg-[#181818] text-white gap-3">
                <div className="w-11 h-11 rounded-full bg-[#E7B900]/15 border border-[#E7B900]/40 flex items-center justify-center text-[#E7B900]">
                  <Radio size={20} />
                </div>
                <h2 className="text-sm font-semibold">
                  RTSP Stream Pending Backend Ingestion
                </h2>
                <p className="text-xs text-white/75 max-w-md leading-relaxed">
                  Endpoint <span className="font-mono text-[#E7B900]">{selectedCam.rtsp_url}</span> is configured but not connected. Web browsers cannot ingest RTSP streams directly; connect the SIGHTFORGE FastAPI/AI Engine RTSP gateway to stream this feed.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const webcam = cameras.find((c) => c.source_type === 'hardware_webcam');
                    if (webcam) handleSelectCamera(webcam);
                  }}
                  className="mt-1 min-h-[40px] px-4 py-2 rounded-lg bg-[#E7B900] hover:bg-[#D4A800] text-[#171717] font-semibold text-xs transition-colors cursor-pointer"
                >
                  Switch to Local Hardware Camera
                </button>
              </div>
            )}

            {/* Computer Vision Object Detection Canvas Overlay (never shown on errors or disconnected cameras) */}
            {showAnnotations && isInferenceActive && sourceDimensions.width > 0 && (
              <ObjectDetectionOverlay
                videoRef={webcamVideoRef}
                detections={detections}
                poses={poses}
                sourceWidth={sourceDimensions.width}
                sourceHeight={sourceDimensions.height}
                objectFit={isSelectedDemo ? 'cover' : 'contain'}
                showLabels={showLabels}
                showConfidence={showConfidence}
                showTrackIds={showTrackIds}
                showSkeleton={showSkeleton}
                showKeypoints={showKeypoints}
                color={CLASS_COLORS['Person'] || '#3F8F5B'}
                debugMode={debugMode}
              />
            )}

            {/* Viewport Top Bar (z-30 so always legible above permission backdrop) */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-30">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#111310]/95 backdrop-blur-xs border border-white/25 text-white text-xs shadow-sm max-w-[85%] truncate">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    cvError || (isSelectedWebcam && (cameraStatus === 'denied' || cameraStatus === 'unavailable' || cameraStatus === 'error'))
                      ? 'bg-[#FDA4AF]'
                      : isSelectedRtspPending || (isSelectedWebcam && cameraStatus !== 'connected')
                      ? 'bg-[#F5CC2E]'
                      : isSelectedDemo
                      ? 'bg-[#60A5FA]'
                      : 'bg-[#4ADE80] animate-pulse'
                  }`}
                />
                <span className="font-semibold text-white truncate">{selectedCam.name}</span>
                <span className="text-white/40">|</span>
                {cvError ? (
                  <span className="font-mono text-[11px] font-semibold text-[#FFE4E6]">
                    {engineStatus}
                  </span>
                ) : isSelectedRtspPending ? (
                  <span className="font-mono text-[11px] font-semibold text-[#FDE047]">
                    RTSP not connected
                  </span>
                ) : isSelectedWebcam && cameraStatus !== 'connected' ? (
                  <span className="font-mono text-[11px] font-semibold text-[#FFE4E6]">
                    {cameraStatus === 'requesting'
                      ? 'Requesting permission...'
                      : cameraStatus === 'denied'
                      ? 'Permission denied'
                      : cameraStatus === 'unavailable'
                      ? 'Camera unavailable'
                      : cameraStatus === 'error'
                      ? 'Camera error'
                      : 'Camera disconnected'}
                  </span>
                ) : (
                  <>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider ${
                        isSelectedDemo
                          ? 'bg-[#1D4ED8]/80 text-white'
                          : 'bg-[#15803D]/90 text-white'
                      }`}
                    >
                      {isSelectedDemo ? 'DEMO' : 'LIVE'}
                    </span>
                    <span className="font-mono text-[11px] text-[#FDE047]">
                      {!isModelReady || isModelInitializing
                        ? 'Model loading...'
                        : hasValidInference
                        ? personCount === 0
                          ? '0 people (No person detected)'
                          : `${personCount} ${personCount === 1 ? 'person' : 'people'}`
                        : 'Model ready'}
                    </span>
                    <span className="text-white/40">|</span>
                    <span className="font-mono text-[11px] text-white/90">
                      {hasValidInference
                        ? `${trackedPersonCount} ${trackedPersonCount === 1 ? 'track' : 'tracks'}`
                        : 'Tracks: --'}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => setIsFullScreen(!isFullScreen)}
                  className="p-1.5 rounded-lg bg-[#111310]/95 backdrop-blur-xs border border-white/25 text-white hover:bg-black transition-colors cursor-pointer"
                  title={isFullScreen ? 'Exit Fullscreen' : 'Fullscreen'}
                >
                  {isFullScreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
              </div>
            </div>

            {/* Viewport Bottom Floating Status (z-30, high contrast, honest placeholders) */}
            <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none z-30 text-[11px] font-mono text-white">
              <span className="px-2.5 py-1 rounded-md bg-[#111310]/95 border border-white/25 text-white font-medium">
                {isSelectedDemo
                  ? 'DEMO IMAGE'
                  : isSelectedWebcam && cameraStatus === 'connected' && liveFps !== null
                  ? `FPS: ${liveFps}`
                  : 'FPS: --'}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-[#111310]/95 border border-white/25 text-white/90">
                {hasValidInference && liveLatency > 0 ? `${liveLatency} ms` : '-- ms'}
              </span>
              {apiHealth && (
                <button
                  type="button"
                  onClick={() => runApiHealthCheck()}
                  disabled={isCheckingApi}
                  title={`${apiHealth.message}${
                    apiHealth.latencyMs !== null ? ` (${apiHealth.latencyMs} ms)` : ''
                  } — Click to re-check`}
                  className="pointer-events-auto hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#111310]/95 hover:bg-black border border-white/25 text-white/95 transition-colors cursor-pointer"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      apiHealth.status === 'online'
                        ? 'bg-[#4ADE80]'
                        : apiHealth.status === 'degraded'
                        ? 'bg-[#F5CC2E]'
                        : 'bg-[#FDA4AF]'
                    }`}
                  />
                  <span>
                    API:{' '}
                    {isCheckingApi
                      ? 'CHECKING...'
                      : apiHealth.status === 'online'
                      ? apiHealth.mode === 'local-edge'
                        ? 'ONLINE (Edge)'
                        : 'ONLINE'
                      : apiHealth.status === 'degraded'
                      ? 'DEGRADED'
                      : 'OFFLINE'}
                  </span>
                </button>
              )}
              {isRecording && (
                <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#BE123C] text-white font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                  REC {recordSeconds}s
                </span>
              )}
            </div>
          </div>

          {/* Stream Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white border border-[#D9DCD5] text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                disabled={engineStatus === 'MODEL_UNAVAILABLE' || engineStatus === 'INFERENCE_ERROR'}
                title={
                  engineStatus === 'MODEL_UNAVAILABLE' || engineStatus === 'INFERENCE_ERROR'
                    ? 'Inference controls are unavailable until the CV model initializes'
                    : isPlaying
                    ? 'Pause live inference'
                    : 'Resume live inference'
                }
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer ${
                  isPlaying
                    ? 'bg-[#F2F3EF] hover:bg-[#E5E8E2] text-[#1B1D1A]'
                    : 'bg-[#3F8F5B] hover:bg-[#34784C] text-white'
                }`}
              >
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                <span>{isPlaying ? 'Pause Inference' : 'Resume Inference'}</span>
              </button>

              <button
                type="button"
                onClick={handleSnapshot}
                disabled={!isSelectedWebcam || cameraStatus !== 'connected'}
                title={
                  !isSelectedWebcam || cameraStatus !== 'connected'
                    ? 'Connect a live camera stream to capture a snapshot'
                    : 'Capture snapshot'
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F7F3] hover:bg-[#F2F3EF] disabled:opacity-45 disabled:cursor-not-allowed text-[#555B55] hover:text-[#1B1D1A] border border-[#D9DCD5] transition-colors cursor-pointer"
              >
                <Download size={14} />
                <span>Snapshot</span>
              </button>

              <button
                type="button"
                onClick={() => setIsRecording(!isRecording)}
                disabled={!isSelectedWebcam || cameraStatus !== 'connected'}
                title={
                  !isSelectedWebcam || cameraStatus !== 'connected'
                    ? 'Connect a live camera stream to start recording'
                    : 'Toggle recording'
                }
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer ${
                  isRecording
                    ? 'bg-[#FFF0F3] text-[#D96B83] border-[#D96B83]/40'
                    : 'bg-[#F7F7F3] hover:bg-[#F2F3EF] text-[#555B55] hover:text-[#1B1D1A] border-[#D9DCD5]'
                }`}
              >
                <Video size={14} />
                <span>{isRecording ? 'Stop Recording' : 'Record'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowAnnotations(!showAnnotations)}
                disabled={engineStatus === 'MODEL_UNAVAILABLE' || engineStatus === 'INFERENCE_ERROR'}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium disabled:opacity-45 disabled:cursor-not-allowed transition-colors ${
                  showAnnotations
                    ? 'bg-[#FFF9E8] border-[#E7B900] text-[#1B1D1A]'
                    : 'bg-[#F7F7F3] border-[#D9DCD5] text-[#747A73]'
                }`}
              >
                {showAnnotations ? <Eye size={13} /> : <EyeOff size={13} />}
                <span>Boxes</span>
              </button>

              <span
                title="Browser COCO-SSD detects bounding boxes only. Connect the backend YOLOv8-Pose model for anatomical pose keypoints."
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D9DCD5] bg-[#F7F7F3] text-[#747A73] text-[11px] font-medium select-none"
              >
                <Scan size={13} />
                <span>Pose: Unavailable (COCO-SSD)</span>
              </span>

              <button
                type="button"
                onClick={() => setDebugMode(!debugMode)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                  debugMode
                    ? 'bg-[#EEF8F0] border-[#3F8F5B] text-[#3F8F5B]'
                    : 'bg-[#F7F7F3] border-[#D9DCD5] text-[#747A73]'
                }`}
              >
                <Bug size={13} />
                <span>Diagnostic</span>
              </button>
            </div>
          </div>

          {/* Model Inference Threshold Sliders */}
          <div className="p-3.5 rounded-xl bg-white border border-[#D9DCD5] space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-[#1B1D1A]">
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal size={14} className="text-[#E7B900]" />
                <span>Detection &amp; Tracker Thresholds</span>
              </div>
              <span className="font-mono text-[11px] text-[#747A73]">
                Client COCO-SSD + Greedy IoU Tracker
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="flex justify-between text-[#555B55] mb-1">
                  <span>Confidence Threshold</span>
                  <span className="font-mono font-bold text-[#1B1D1A]">
                    {Math.round(confidenceThreshold * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="0.9"
                  step="0.05"
                  value={confidenceThreshold}
                  onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                  className="w-full accent-[#E7B900] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[#555B55] mb-1">
                  <span>IoU Match Threshold (Greedy)</span>
                  <span className="font-mono font-bold text-[#1B1D1A]">
                    {Math.round(iouThreshold * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="0.8"
                  step="0.05"
                  value={iouThreshold}
                  onChange={(e) => setIouThreshold(parseFloat(e.target.value))}
                  className="w-full accent-[#E7B900] cursor-pointer"
                />
              </div>
            </div>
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

          {/* Activity Event Feed */}
          <div className="p-4 rounded-xl bg-white border border-[#D9DCD5] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1B1D1A]">
                <Clock size={14} className="text-[#3F8F5B]" />
                <span>Recent Detection Events</span>
              </div>
              <span className="text-[11px] text-[#747A73]">{events.length} logged</span>
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scroll text-xs">
              {events.length > 0 ? (
                events.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-[#F7F7F3] border border-[#ECEEEA]"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#3F8F5B]" />
                      <span className="font-semibold text-[#1B1D1A]">{evt.className}</span>
                      <span className="text-[11px] font-mono text-[#555B55]">
                        Track #{evt.trackId}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-[#747A73]">
                      <span>{Math.round(evt.confidence * 100)}% conf</span>
                      <span className="font-mono">{evt.timestamp}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-xs text-[#747A73]">
                  No detection events logged yet. Connect your camera and allow access to begin live inference.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Register RTSP Endpoint Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl bg-white border border-[#D9DCD5] shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#D9DCD5]">
              <h2 className="text-sm font-bold text-[#1B1D1A]">Register RTSP Endpoint</h2>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg text-[#747A73] hover:text-[#1B1D1A] hover:bg-[#F2F3EF]"
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleAddCamera} className="p-5 space-y-4 text-xs">
              <p className="text-[11px] text-[#555B55] bg-[#F7F7F3] border border-[#D9DCD5] rounded-lg p-2.5 leading-relaxed">
                RTSP endpoints are registered in pending status until the SIGHTFORGE backend RTSP gateway verifies and transcodes the stream.
              </p>
              {rtspFormError && (
                <p role="alert" className="text-[11px] text-[#B91C1C] font-medium">
                  {rtspFormError}
                </p>
              )}
              <div>
                <label className="block font-semibold text-[#1B1D1A] mb-1">Camera Name</label>
                <input
                  type="text"
                  required
                  value={newCamName}
                  onChange={(e) => setNewCamName(e.target.value)}
                  placeholder="e.g., Loading Dock Gate 2"
                  className="w-full px-3 py-2 rounded-lg border border-[#D9DCD5] bg-[#F7F7F3] text-[#1B1D1A] focus:outline-none focus:border-[#E7B900] focus:bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1B1D1A] mb-1">RTSP Endpoint</label>
                <input
                  type="text"
                  required
                  value={newCamRtsp}
                  onChange={(e) => setNewCamRtsp(e.target.value)}
                  placeholder="rtsp://192.168.10.55:554/stream1"
                  className="w-full px-3 py-2 rounded-lg border border-[#D9DCD5] bg-[#F7F7F3] text-[#1B1D1A] font-mono focus:outline-none focus:border-[#E7B900] focus:bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1B1D1A] mb-1">Location / Zone</label>
                <input
                  type="text"
                  value={newCamLocation}
                  onChange={(e) => setNewCamLocation(e.target.value)}
                  placeholder="e.g., East Perimeter"
                  className="w-full px-3 py-2 rounded-lg border border-[#D9DCD5] bg-[#F7F7F3] text-[#1B1D1A] focus:outline-none focus:border-[#E7B900] focus:bg-white"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ECEEEA]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg border border-[#D9DCD5] text-[#555B55] hover:bg-[#F7F7F3] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#E7B900] hover:bg-[#D4A800] text-[#111310] font-semibold"
                >
                  Register Endpoint
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
