'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { publicConfig } from '../config/env';

export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'connected'
  | 'denied'
  | 'unavailable'
  | 'error';

export type CameraDeviceOption = {
  deviceId: string;
  label: string;
};

export type CameraState = {
  status: CameraStatus;
  error: string | null;
  stream: MediaStream | null;
  dimensions: { width: number; height: number } | null;
};

function detectEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function waitForVideoMetadataAndFrame(
  video: HTMLVideoElement,
  timeoutMs = 6000
): Promise<{ width: number; height: number }> {
  if (video.videoWidth > 0 && video.videoHeight > 0 && video.readyState >= 1) {
    return Promise.resolve({
      width: video.videoWidth,
      height: video.videoHeight,
    });
  }

  return new Promise((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      video.removeEventListener('loadedmetadata', handleReady);
      video.removeEventListener('loadeddata', handleReady);
      video.removeEventListener('canplay', handleReady);
      video.removeEventListener('error', handleError);
      clearTimeout(timer);
    };

    const handleReady = () => {
      if (settled) return;
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        settled = true;
        cleanup();
        resolve({
          width: video.videoWidth,
          height: video.videoHeight,
        });
      }
    };

    const handleError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Video metadata could not load.'));
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        resolve({
          width: video.videoWidth,
          height: video.videoHeight,
        });
      } else {
        reject(new Error('Camera returned an invalid video frame.'));
      }
    }, timeoutMs);

    video.addEventListener('loadedmetadata', handleReady);
    video.addEventListener('loadeddata', handleReady);
    video.addEventListener('canplay', handleReady);
    video.addEventListener('error', handleError);
    handleReady();
  });
}

export function mapCameraError(
  err: unknown,
  inIframe: boolean
): { status: CameraStatus; message: string; errorName: string } {
  const errorName =
    err instanceof DOMException || (err && typeof err === 'object' && 'name' in err)
      ? String((err as { name?: unknown }).name || '')
      : '';

  if (
    errorName === 'NotAllowedError' ||
    errorName === 'PermissionDeniedError' ||
    errorName === 'SecurityError'
  ) {
    return {
      status: 'denied',
      errorName,
      message: inIframe
        ? 'Camera access denied. Allow camera permission in browser settings and reload, or open the standalone HTTPS deployment URL if the host preview restricts camera hardware.'
        : 'Camera access denied. Enable camera permission in your browser site settings, then click Retry Camera.',
    };
  }

  if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
    return {
      status: 'unavailable',
      errorName,
      message: 'No camera device was found. Connect a camera and retry.',
    };
  }

  if (
    errorName === 'NotReadableError' ||
    errorName === 'TrackStartError' ||
    errorName === 'AbortError'
  ) {
    return {
      status: 'error',
      errorName,
      message:
        'Camera is busy or unavailable. Close other applications using the camera and retry.',
    };
  }

  if (errorName === 'OverconstrainedError') {
    return {
      status: 'error',
      errorName,
      message:
        'Requested camera resolution is unsupported. Click Retry Camera to connect using default camera constraints.',
    };
  }

  if (errorName === 'InvalidStateError') {
    return {
      status: 'error',
      errorName,
      message:
        'Camera cannot start while the browser tab or media pipeline is inactive. Focus this window and retry.',
    };
  }

  return {
    status: 'error',
    errorName,
    message: err instanceof Error ? err.message : 'Camera initialization failed.',
  };
}

function buildPrimaryConstraints(targetDeviceId?: string): MediaStreamConstraints {
  const baseVideo: MediaTrackConstraints = {
    width: { ideal: 1920, min: 1280 },
    height: { ideal: 1080, min: 720 },
    frameRate: { ideal: 30, max: 30 },
  };

  if (targetDeviceId) {
    baseVideo.deviceId = { ideal: targetDeviceId };
  } else {
    baseVideo.facingMode = { ideal: publicConfig.defaultCamera };
  }

  return {
    audio: false,
    video: baseVideo,
  };
}

function build720pFallbackConstraints(targetDeviceId?: string): MediaStreamConstraints {
  const baseVideo: MediaTrackConstraints = {
    width: { ideal: 1280 },
    height: { ideal: 720 },
  };

  if (targetDeviceId) {
    baseVideo.deviceId = { ideal: targetDeviceId };
  } else {
    baseVideo.facingMode = { ideal: publicConfig.defaultCamera };
  }

  return {
    audio: false,
    video: baseVideo,
  };
}

function buildFallbackConstraints(targetDeviceId?: string): MediaStreamConstraints {
  return {
    audio: false,
    video: targetDeviceId ? { deviceId: { ideal: targetDeviceId } } : true,
  };
}

function isConstraintError(err: unknown): boolean {
  const errName =
    err instanceof DOMException || (err && typeof err === 'object' && 'name' in err)
      ? String((err as { name?: unknown }).name || '')
      : '';
  return errName === 'OverconstrainedError' || errName === 'ConstraintNotSatisfiedError';
}

async function acquireStreamWithFallback(
  targetDeviceId?: string
): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia(
      buildPrimaryConstraints(targetDeviceId)
    );
  } catch (err: unknown) {
    if (!isConstraintError(err)) {
      throw err;
    }
    // Fall back smoothly to 1280x720 if the hardware camera does not support 1080p min/ideal constraints
    try {
      return await navigator.mediaDevices.getUserMedia(
        build720pFallbackConstraints(targetDeviceId)
      );
    } catch (fallbackErr: unknown) {
      if (!isConstraintError(fallbackErr)) {
        throw fallbackErr;
      }
      // Final fallback to device default constraints
      return navigator.mediaDevices.getUserMedia(
        buildFallbackConstraints(targetDeviceId)
      );
    }
  }
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestIdRef = useRef(0);
  const inFlightRef = useRef(false);
  const [isEmbeddedIframe, setIsEmbeddedIframe] = useState(false);
  const [devices, setDevices] = useState<CameraDeviceOption[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string>('');

  const [state, setState] = useState<CameraState>({
    status: 'idle',
    error: null,
    stream: null,
    dimensions: null,
  });

  useEffect(() => {
    setIsEmbeddedIframe(detectEmbeddedIframe());
  }, []);

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return [];
    }
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const cams = list
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`,
        }));
      setDevices(cams);
      return cams;
    } catch {
      return [];
    }
  }, []);

  const releaseTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      try {
        videoRef.current.pause();
      } catch {
        // Ignore pause error if element was detached
      }
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    requestIdRef.current += 1;
    inFlightRef.current = false;
    releaseTracks();
    setState({
      status: 'idle',
      error: null,
      stream: null,
      dimensions: null,
    });
  }, [releaseTracks]);

  const startCamera = useCallback(
    async (preferredDeviceId?: string) => {
      if (typeof window === 'undefined' || typeof navigator === 'undefined') {
        return;
      }

      // Prevent duplicate concurrent initialization requests (e.g., rapid double-click)
      if (inFlightRef.current && !preferredDeviceId) {
        return;
      }

      if (!window.isSecureContext) {
        setState({
          status: 'unavailable',
          error: 'Camera requires HTTPS or localhost.',
          stream: null,
          dimensions: null,
        });
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setState({
          status: 'unavailable',
          error: 'Camera API is unavailable in this browser context.',
          stream: null,
          dimensions: null,
        });
        return;
      }

      const requestId = ++requestIdRef.current;
      inFlightRef.current = true;
      const targetDeviceId = preferredDeviceId ?? activeDeviceId;

      setState({
        status: 'requesting',
        error: null,
        stream: null,
        dimensions: null,
      });

      try {
        // Always release any existing tracks before opening a new stream
        releaseTracks();

        const stream = await acquireStreamWithFallback(targetDeviceId || undefined);

        if (requestIdRef.current !== requestId) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        const video = videoRef.current;
        if (!video) {
          stream.getTracks().forEach((track) => track.stop());
          throw new Error('Camera video element is unavailable.');
        }

        streamRef.current = stream;
        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;

        const dims = await waitForVideoMetadataAndFrame(video);
        if (requestIdRef.current !== requestId) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        await video.play();
        if (requestIdRef.current !== requestId) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        const primaryTrack = stream.getVideoTracks()[0];
        if (!primaryTrack || primaryTrack.readyState !== 'live') {
          throw new Error('Camera stream is not live.');
        }

        if (typeof primaryTrack.applyConstraints === 'function') {
          try {
            await primaryTrack.applyConstraints({
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            });
          } catch {
            // Hardware camera may not support 1080p; keep negotiated stream
          }
        }

        if (requestIdRef.current !== requestId) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        const trackSettings = primaryTrack.getSettings?.();
        if (trackSettings?.deviceId) {
          setActiveDeviceId(trackSettings.deviceId);
        }

        const negotiatedDims =
          video.videoWidth > 0 && video.videoHeight > 0
            ? { width: video.videoWidth, height: video.videoHeight }
            : trackSettings?.width && trackSettings?.height
            ? { width: trackSettings.width, height: trackSettings.height }
            : dims;

        primaryTrack.onended = () => {
          if (requestIdRef.current !== requestId) return;
          streamRef.current = null;
          if (videoRef.current) {
            videoRef.current.srcObject = null;
          }
          setState({
            status: 'unavailable',
            error: 'Camera disconnected. Reconnect your device and click Retry Camera.',
            stream: null,
            dimensions: null,
          });
        };

        await refreshDevices();

        setState({
          status: 'connected',
          error: null,
          stream,
          dimensions: negotiatedDims,
        });
      } catch (err: unknown) {
        releaseTracks();
        if (requestIdRef.current !== requestId) return;

        const mapped = mapCameraError(err, detectEmbeddedIframe());
        setState({
          status: mapped.status,
          error: mapped.message,
          stream: null,
          dimensions: null,
        });
      } finally {
        if (requestIdRef.current === requestId) {
          inFlightRef.current = false;
        }
      }
    },
    [activeDeviceId, refreshDevices, releaseTracks]
  );

  const switchDevice = useCallback(
    async (deviceId: string) => {
      setActiveDeviceId(deviceId);
      await startCamera(deviceId);
    },
    [startCamera]
  );

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      inFlightRef.current = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => {
          track.onended = null;
          track.stop();
        });
        streamRef.current = null;
      }
    };
  }, []);

  return {
    videoRef,
    stream: state.stream,
    status: state.status,
    error: state.error,
    dimensions: state.dimensions,
    isEmbeddedIframe,
    devices,
    activeDeviceId,
    startCamera,
    stopCamera,
    switchDevice,
  };
}
