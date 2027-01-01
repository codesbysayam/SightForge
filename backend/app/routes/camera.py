# ==============================================================================
# camera.py - Edge RTSP Camera Routing & State Management
# ==============================================================================

import secrets
from typing import List

from fastapi import APIRouter, HTTPException, status

from backend.app.schemas.camera import CameraCreate, CameraResponse

router = APIRouter()

# Runtime camera registry (starts empty; never seeded with fabricated mock streams)
IN_MEMORY_CAM_REGISTRY: List[CameraResponse] = []


@router.get("", response_model=List[CameraResponse])
async def list_cameras() -> List[CameraResponse]:
    """
    Fetch all registered camera streams.
    """
    return IN_MEMORY_CAM_REGISTRY


@router.post("", response_model=CameraResponse, status_code=status.HTTP_201_CREATED)
async def register_camera(payload: CameraCreate) -> CameraResponse:
    """
    Validate and register a new RTSP camera channel configuration.
    The stream remains in 'pending_rtsp' state until a backend RTSP ingest worker connects.
    """
    if any(cam.rtsp_url == payload.rtsp_url for cam in IN_MEMORY_CAM_REGISTRY):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Camera with RTSP stream endpoint '{payload.rtsp_url}' already registered.",
        )

    new_id = f"CAM-{secrets.token_hex(3).upper()}"
    new_cam = CameraResponse(
        id=new_id,
        name=payload.name,
        rtsp_url=payload.rtsp_url,
        is_active=False,
        location=payload.location or "Unassigned Zone",
        resolution="Unknown",
        fps=0,
        bitrate="0 kbps",
        device_status="pending_rtsp",
        gpu_allocated="unassigned",
        active_tracks=0,
        classes=payload.classes or ["Person"],
        feed_url="",
    )

    IN_MEMORY_CAM_REGISTRY.append(new_cam)
    return new_cam


@router.delete("/{camera_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_camera(camera_id: str) -> None:
    """
    Remove a registered camera channel by ID.
    """
    for idx, cam in enumerate(IN_MEMORY_CAM_REGISTRY):
        if cam.id == camera_id:
            IN_MEMORY_CAM_REGISTRY.pop(idx)
            return
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Camera '{camera_id}' not found.",
    )
