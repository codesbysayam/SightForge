'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface CVDetection {
  class_id: number;
  class_name: string;
  confidence: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  track_id: number | string | null;
  x1_norm?: number;
  y1_norm?: number;
  x2_norm?: number;
  y2_norm?: number;
}

export interface CVKeypoint {
  name: string;
  x: number;
  y: number;
  confidence: number;
}

export interface CVPose {
  person_index: number;
  track_id: number | string | null;
  keypoints: CVKeypoint[];
}

export interface CVFrame {
  stream_id: string;
  frame_id: number;
  timestamp: number;
  frame_width: number;
  frame_height: number;
  detections: CVDetection[];
  poses: CVPose[];
  faces: unknown[];
  person_count: number;
  tracked_person_count: number;
  inference_ms: number;
  model: string;
  device: string;
}

export function createEmptyCVFrame(streamId = 'none'): CVFrame {
  return {
    stream_id: streamId,
    frame_id: 0,
    timestamp: 0,
    frame_width: 0,
    frame_height: 0,
    detections: [],
    poses: [],
    faces: [],
    person_count: 0,
    tracked_person_count: 0,
    inference_ms: 0,
    model: 'uninitialized',
    device: 'none',
  };
}

export const EMPTY_CV_FRAME: CVFrame = createEmptyCVFrame('none');

export function shouldAcceptCVFrame(
  current: CVFrame,
  incoming: CVFrame,
  activeStreamId?: string
): boolean {
  if (!incoming || typeof incoming.frame_id !== 'number' || incoming.frame_id <= 0) {
    return false;
  }

  // Reject frames belonging to an inactive or previously switched camera stream
  if (activeStreamId && incoming.stream_id !== activeStreamId) {
    return false;
  }

  // Reject out-of-order or duplicate frames on the same stream
  if (
    current.stream_id === incoming.stream_id &&
    current.frame_id > 0 &&
    incoming.frame_id <= current.frame_id
  ) {
    return false;
  }

  return true;
}

export function isCVFrameStale(
  frame: CVFrame,
  nowMs: number,
  staleAfterMs: number
): boolean {
  if (frame.frame_id <= 0 || frame.timestamp <= 0) {
    return false;
  }
  return nowMs - frame.timestamp > staleAfterMs;
}

export interface UseCVFrameOptions {
  activeStreamId?: string;
  staleAfterMs?: number;
}

export function useCVFrame(options: UseCVFrameOptions = {}) {
  const { activeStreamId, staleAfterMs = 5000 } = options;
  const [cvFrame, setCVFrame] = useState<CVFrame>(() =>
    createEmptyCVFrame(activeStreamId ?? 'none')
  );
  const [isStale, setIsStale] = useState(false);
  const [droppedFrameCount, setDroppedFrameCount] = useState(0);

  const activeStreamRef = useRef<string | undefined>(activeStreamId);
  const lastAcceptedRef = useRef<CVFrame>(cvFrame);

  useEffect(() => {
    activeStreamRef.current = activeStreamId;
  }, [activeStreamId]);

  const receiveFrame = useCallback((frame: CVFrame): boolean => {
    const accepted = shouldAcceptCVFrame(
      lastAcceptedRef.current,
      frame,
      activeStreamRef.current
    );

    if (!accepted) {
      setDroppedFrameCount((count) => count + 1);
      return false;
    }

    lastAcceptedRef.current = frame;
    setIsStale(false);
    setCVFrame(frame);
    return true;
  }, []);

  const resetFrame = useCallback((nextStreamId?: string) => {
    const targetStreamId = nextStreamId ?? activeStreamRef.current ?? 'none';
    if (nextStreamId) {
      activeStreamRef.current = nextStreamId;
    }
    const empty = createEmptyCVFrame(targetStreamId);
    lastAcceptedRef.current = empty;
    setIsStale(false);
    setCVFrame(empty);
  }, []);

  // Automatically expire stale frames so overlays never freeze on dropped streams
  useEffect(() => {
    if (cvFrame.frame_id <= 0 || cvFrame.timestamp <= 0 || staleAfterMs <= 0) {
      return;
    }

    const checkInterval = Math.min(1000, Math.max(250, Math.floor(staleAfterMs / 4)));
    const timer = window.setInterval(() => {
      if (isCVFrameStale(lastAcceptedRef.current, Date.now(), staleAfterMs)) {
        const expired = createEmptyCVFrame(activeStreamRef.current ?? 'none');
        lastAcceptedRef.current = expired;
        setIsStale(true);
        setCVFrame(expired);
      }
    }, checkInterval);

    return () => window.clearInterval(timer);
  }, [cvFrame.frame_id, cvFrame.timestamp, staleAfterMs]);

  return {
    cvFrame,
    detections: cvFrame.detections,
    poses: cvFrame.poses,
    personCount: cvFrame.person_count,
    trackedPersonCount: cvFrame.tracked_person_count,
    isStale,
    droppedFrameCount,
    receiveFrame,
    resetFrame,
  };
}
