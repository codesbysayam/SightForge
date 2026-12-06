'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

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

  if (errorName === 'NotAllowedError' || errorName === 'SecurityError') {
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

  if (errorName === 'NotReadableError' || errorName === 'AbortError') {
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

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestIdRef = useRef(0);
  const lastErrorNameRef = useRef<string>('');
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
    lastErrorNameRef.current = '';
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
      const requestId = ++requestIdRef.current;

      if (typeof window === 'undefined' || typeof navigator === 'undefined') {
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

      const useFallbackConstraints = lastErrorNameRef.current === 'OverconstrainedError';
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

        const videoConstraint: MediaTrackConstraints | boolean = useFallbackConstraints
          ? targetDeviceId
            ? { deviceId: { ideal: targetDeviceId } }
            : true
          : targetDeviceId
          ? {
              deviceId: { exact: targetDeviceId },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            }
          : {
              facingMode: 'user',
              width: { ideal: 1280 },
              height: { ideal: 720 },
            };

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: videoConstraint,
        });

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

        const trackSettings = primaryTrack.getSettings?.();
        if (trackSettings?.deviceId) {
          setActiveDeviceId(trackSettings.deviceId);
        }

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

        lastErrorNameRef.current = '';
        await refreshDevices();

        setState({
          status: 'connected',
          error: null,
          stream,
          dimensions: dims,
        });
      } catch (err: unknown) {
        releaseTracks();
        if (requestIdRef.current !== requestId) return;

        const mapped = mapCameraError(err, detectEmbeddedIframe());
        lastErrorNameRef.current = mapped.errorName;

        setState({
          status: mapped.status,
          error: mapped.message,
          stream: null,
          dimensions: null,
        });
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
