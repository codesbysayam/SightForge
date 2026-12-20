'use client';

import React, { useEffect, useRef } from 'react';
import { CVDetection, CVPose, CVKeypoint } from '../hooks/useCVFrame';

export type Detection = CVDetection;
export type Pose = CVPose;
export type Keypoint = CVKeypoint;

export interface ObjectDetectionOverlayProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  detections: CVDetection[];
  poses?: CVPose[];
  sourceWidth?: number;
  sourceHeight?: number;
  objectFit?: 'contain' | 'cover';
  showLabels?: boolean;
  showConfidence?: boolean;
  showTrackIds?: boolean;
  showSkeleton?: boolean;
  showKeypoints?: boolean;
  personOnly?: boolean;
  color?: string;
  debugMode?: boolean;
}

const SKELETON_PAIRS: [string, string][] = [
  ['nose', 'left_eye'],
  ['nose', 'right_eye'],
  ['left_eye', 'left_ear'],
  ['right_eye', 'right_ear'],
  ['left_shoulder', 'right_shoulder'],
  ['left_shoulder', 'left_elbow'],
  ['left_elbow', 'left_wrist'],
  ['right_shoulder', 'right_elbow'],
  ['right_elbow', 'right_wrist'],
  ['left_shoulder', 'left_hip'],
  ['right_shoulder', 'right_hip'],
  ['left_hip', 'right_hip'],
];

/**
 * Compute rendered video/image box inside its container for object-contain or object-cover
 * so canvas bounding boxes align accurately even when camera aspect ratio differs from 16:9.
 */
export function computeMediaProjection(
  containerW: number,
  containerH: number,
  srcW: number,
  srcH: number,
  objectFit: 'contain' | 'cover' = 'contain'
) {
  if (containerW <= 0 || containerH <= 0 || srcW <= 0 || srcH <= 0) {
    return { scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0 };
  }

  const srcAspect = srcW / srcH;
  const containerAspect = containerW / containerH;

  let drawW = containerW;
  let drawH = containerH;

  if (objectFit === 'contain') {
    if (srcAspect > containerAspect) {
      drawW = containerW;
      drawH = containerW / srcAspect;
    } else {
      drawH = containerH;
      drawW = containerH * srcAspect;
    }
  } else {
    if (srcAspect > containerAspect) {
      drawH = containerH;
      drawW = containerH * srcAspect;
    } else {
      drawW = containerW;
      drawH = containerW / srcAspect;
    }
  }

  return {
    scaleX: drawW / srcW,
    scaleY: drawH / srcH,
    offsetX: (containerW - drawW) / 2,
    offsetY: (containerH - drawH) / 2,
  };
}

/**
 * ObjectDetectionOverlay sits directly above the camera `<video>` element and uses
 * a DPR-scaled `<canvas>` to draw real-time bounding boxes returned by the CV engine.
 */
export function ObjectDetectionOverlay({
  videoRef,
  detections = [],
  poses = [],
  sourceWidth = 1280,
  sourceHeight = 720,
  objectFit = 'contain',
  showLabels = true,
  showConfidence = true,
  showTrackIds = true,
  showSkeleton = false,
  showKeypoints = false,
  personOnly = true,
  color = '#3B82F6',
  debugMode = false,
}: ObjectDetectionOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!canvas) return;

    const visibleDetections = personOnly
      ? (detections || []).filter(
          (d) => d.class_name && d.class_name.trim().toLowerCase() === 'person'
        )
      : detections || [];

    const draw = () => {
      const srcW =
        video && video.videoWidth > 0 ? video.videoWidth : sourceWidth || 1280;
      const srcH =
        video && video.videoHeight > 0 ? video.videoHeight : sourceHeight || 720;

      if (!srcW || !srcH) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Always clear previous frame so stale boxes never linger on empty frames
      ctx.clearRect(0, 0, rect.width, rect.height);

      if (visibleDetections.length === 0 && (!poses || poses.length === 0)) {
        return;
      }

      const { scaleX, scaleY, offsetX, offsetY } = computeMediaProjection(
        rect.width,
        rect.height,
        srcW,
        srcH,
        objectFit
      );

      for (const det of visibleDetections) {
        const x = Math.round(offsetX + det.x1 * scaleX);
        const y = Math.round(offsetY + det.y1 * scaleY);
        const w = Math.round((det.x2 - det.x1) * scaleX);
        const h = Math.round((det.y2 - det.y1) * scaleY);

        if (w <= 0 || h <= 0) continue;

        // Primary bounding box
        ctx.lineWidth = 2;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.strokeRect(x, y, w, h);

        // Crisp sky cyan corner brackets
        const cornerLen = Math.min(14, w * 0.22, h * 0.22);
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#38BDF8';

        // Top-left
        ctx.beginPath();
        ctx.moveTo(x, y + cornerLen);
        ctx.lineTo(x, y);
        ctx.lineTo(x + cornerLen, y);
        ctx.stroke();

        // Top-right
        ctx.beginPath();
        ctx.moveTo(x + w - cornerLen, y);
        ctx.lineTo(x + w, y);
        ctx.lineTo(x + w, y + cornerLen);
        ctx.stroke();

        // Bottom-left
        ctx.beginPath();
        ctx.moveTo(x, y + h - cornerLen);
        ctx.lineTo(x, y + h);
        ctx.lineTo(x + cornerLen, y + h);
        ctx.stroke();

        // Bottom-right
        ctx.beginPath();
        ctx.moveTo(x + w - cornerLen, y + h);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x + w, y + h - cornerLen);
        ctx.stroke();

        if (showLabels) {
          const parts: string[] = [det.class_name];
          if (showTrackIds && det.track_id !== null && det.track_id !== undefined) {
            parts.push(`#${det.track_id}`);
          }
          if (showConfidence) {
            parts.push(`${Math.round(det.confidence * 100)}%`);
          }
          const labelText = parts.join(' ');

          const rootStyles =
            typeof window !== 'undefined'
              ? window.getComputedStyle(document.documentElement)
              : null;
          const uiFont =
            rootStyles?.getPropertyValue('--font-inter').trim() ||
            'system-ui, -apple-system, sans-serif';
          ctx.font = `700 11px ${uiFont}`;
          const textMetrics = ctx.measureText(labelText);
          const paddingH = 7;
          const tagH = 19;
          const tagW = textMetrics.width + paddingH * 2;
          const tagY = Math.max(0, y - tagH);

          ctx.fillStyle = '#3B82F6';
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(x, tagY, tagW, tagH, [4, 4, 0, 0]);
          } else {
            ctx.rect(x, tagY, tagW, tagH);
          }
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(labelText, x + paddingH, tagY + 13);
        }
      }

      if (showSkeleton && poses && poses.length > 0) {
        for (const pose of poses) {
          const kpMap = new Map<string, { x: number; y: number; conf: number }>();
          for (const kp of pose.keypoints) {
            kpMap.set(kp.name, {
              x: offsetX + kp.x * scaleX,
              y: offsetY + kp.y * scaleY,
              conf: kp.confidence,
            });
          }

          ctx.lineWidth = 2;
          ctx.strokeStyle = '#F59E0B';
          for (const [from, to] of SKELETON_PAIRS) {
            const p1 = kpMap.get(from);
            const p2 = kpMap.get(to);
            if (p1 && p2 && p1.conf > 0.4 && p2.conf > 0.4) {
              ctx.beginPath();
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.stroke();
            }
          }

          if (showKeypoints) {
            for (const kp of pose.keypoints) {
              if (kp.confidence > 0.4) {
                const kx = offsetX + kp.x * scaleX;
                const ky = offsetY + kp.y * scaleY;

                ctx.beginPath();
                ctx.arc(kx, ky, 3.5, 0, Math.PI * 2);
                ctx.fillStyle = '#38BDF8';
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = '#0F141E';
                ctx.stroke();
              }
            }
          }
        }
      }

      if (debugMode) {
        const rootStyles =
          typeof window !== 'undefined'
            ? window.getComputedStyle(document.documentElement)
            : null;
        const monoFont =
          rootStyles?.getPropertyValue('--font-jetbrains-mono').trim() ||
          'ui-monospace, SFMono-Regular, monospace';
        ctx.font = `600 10px ${monoFont}`;
        ctx.fillStyle = 'rgba(15, 20, 30, 0.85)';
        ctx.fillRect(offsetX + 8, offsetY + 8, 178, 20);
        ctx.fillStyle = '#38BDF8';
        ctx.fillText(
          `SRC ${srcW}x${srcH} | BOXES ${visibleDetections.length}`,
          offsetX + 14,
          offsetY + 21
        );
      }
    };

    draw();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            draw();
          })
        : null;
    resizeObserver?.observe(canvas);
    window.addEventListener('resize', draw);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', draw);
    };
  }, [
    videoRef,
    detections,
    poses,
    sourceWidth,
    sourceHeight,
    objectFit,
    showLabels,
    showConfidence,
    showTrackIds,
    showSkeleton,
    showKeypoints,
    personOnly,
    color,
    debugMode,
  ]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Object detection overlay"
      className="sf-media-crisp absolute inset-0 w-full h-full pointer-events-none z-10"
    />
  );
}

export default ObjectDetectionOverlay;
