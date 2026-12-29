import logging
import os
from typing import Any, Dict, Optional

import cv2
import numpy as np
from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from backend.app.cv.config import CVConfig
from backend.app.cv.pipeline import CVPipeline


class CVThresholdsUpdate(BaseModel):
    confidence: float = Field(..., ge=0.05, le=0.95)
    iou: float = Field(..., ge=0.05, le=0.95)

router = APIRouter()
logger = logging.getLogger("sightforge.cv")
MAX_FRAME_UPLOAD_BYTES = 10 * 1024 * 1024

_pipeline_instance: Optional[CVPipeline] = None


def get_pipeline() -> CVPipeline:
    global _pipeline_instance
    if _pipeline_instance is None:
        _pipeline_instance = CVPipeline(CVConfig())
    return _pipeline_instance


@router.get("/health")
async def cv_health() -> Dict[str, Any]:
    try:
        pipeline = get_pipeline()
        detector_loaded = pipeline.detector.is_ready() if pipeline.detector else False
        tracker_loaded = pipeline.tracker.is_ready() if pipeline.tracker else False
        pose_loaded = pipeline.pose.is_ready() if pipeline.pose else False

        is_ready = tracker_loaded if pipeline.config.tracking_enabled else detector_loaded
        return {
            "status": "ready" if is_ready else "degraded",
            "detector_loaded": detector_loaded,
            "tracker_loaded": tracker_loaded,
            "pose_loaded": pose_loaded,
            "model": os.path.basename(pipeline.config.person_model),
            "device": pipeline.config.device,
            "tracking_enabled": pipeline.config.tracking_enabled,
            "pose_enabled": pipeline.config.pose_enabled,
        }
    except Exception as e:
        logger.exception("CV health check failed")
        return {
            "status": "unavailable",
            "detector_loaded": False,
            "tracker_loaded": False,
            "pose_loaded": False,
            "error": str(e),
        }


@router.get("/config")
async def get_cv_config() -> Dict[str, Any]:
    """Return active YOLOv8 detector, tracker, and pose thresholds."""
    pipeline = get_pipeline()
    return {
        "confidence": pipeline.config.confidence,
        "iou": pipeline.config.iou,
        "model": os.path.basename(pipeline.config.person_model),
        "tracking_enabled": pipeline.config.tracking_enabled,
        "pose_enabled": pipeline.config.pose_enabled,
    }


@router.post("/config")
async def update_cv_config(payload: CVThresholdsUpdate) -> Dict[str, Any]:
    """Update YOLOv8 confidence and IoU thresholds in real time across detector, tracker, and pose."""
    pipeline = get_pipeline()
    await run_in_threadpool(
        pipeline.set_thresholds,
        payload.confidence,
        payload.iou,
    )
    return {
        "status": "updated",
        "confidence": pipeline.config.confidence,
        "iou": pipeline.config.iou,
    }


@router.post("/reset")
async def reset_tracker(
    camera_id: Optional[str] = Query(default=None, max_length=64),
) -> Dict[str, Any]:
    """Reset persistent tracker state for a specific camera or all cameras."""
    pipeline = get_pipeline()
    reset_cameras = await run_in_threadpool(pipeline.reset_tracker, camera_id)
    return {
        "status": "ok",
        "reset_cameras": reset_cameras,
    }


@router.post("/frame")
async def process_frame(
    file: UploadFile = File(...),
    confidence: float = 0.30,
    iou: float = 0.45,
    camera_id: str = Query(default="default", min_length=1, max_length=64),
    frame_id: Optional[int] = Query(default=None, ge=1),
) -> Dict[str, Any]:
    if not 0.0 <= confidence <= 1.0:
        raise HTTPException(
            status_code=422,
            detail="Confidence must be between 0 and 1.",
        )

    if not 0.0 <= iou <= 1.0:
        raise HTTPException(
            status_code=422,
            detail="IoU must be between 0 and 1.",
        )

    allowed_types = {
        "image/jpeg",
        "image/png",
        "image/webp",
        "application/octet-stream",
    }

    if file.content_type and file.content_type not in allowed_types:
        raise HTTPException(
            status_code=415,
            detail="Upload a JPEG, PNG, or WebP frame.",
        )

    # Read at most one byte beyond the limit so an oversized upload cannot be
    # fully buffered in memory before it is rejected.
    raw_bytes = await file.read(MAX_FRAME_UPLOAD_BYTES + 1)

    if len(raw_bytes) > MAX_FRAME_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Image exceeds the 10 MB limit.",
        )

    if not raw_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded image is empty.",
        )


    encoded = np.frombuffer(raw_bytes, dtype=np.uint8)
    frame = cv2.imdecode(encoded, cv2.IMREAD_COLOR)

    if frame is None:
        raise HTTPException(
            status_code=400,
            detail="Image could not be decoded.",
        )

    try:
        pipeline = get_pipeline()
        pipeline.set_thresholds(confidence=confidence, iou=iou)

        result = await run_in_threadpool(
            pipeline.process_frame,
            frame,
            camera_id,
            frame_id,
        )
        return result.to_dict()

    except HTTPException:
        raise
    except RuntimeError as exc:
        logger.warning("CV model unavailable: %s", exc)
        raise HTTPException(
            status_code=503,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        logger.exception("CV inference failed")
        raise HTTPException(
            status_code=503,
            detail=f"Computer vision inference failed: {exc}",
        ) from exc
