# ==============================================================================
# camera.py - Camera and Stream Data Transfer Objects (Schemas)
# ==============================================================================

from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CameraBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120, description="Unique human-readable name of the camera stream.")
    rtsp_url: str = Field(..., description="Target RTSP or RTSPS network stream URL.")
    is_active: bool = Field(False, description="Indicates if stream analytics are currently active.")
    location: Optional[str] = Field("Unassigned Zone", description="Physical location zone.")
    classes: Optional[List[str]] = Field(
        default_factory=lambda: ["Person"],
        description="Target object categories to run detector on.",
    )

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Camera name cannot be empty.")
        return cleaned

    @field_validator("rtsp_url")
    @classmethod
    def validate_rtsp_url(cls, v: str) -> str:
        cleaned = v.strip()
        if not (cleaned.startswith("rtsp://") or cleaned.startswith("rtsps://")):
            raise ValueError("Stream URL must start with rtsp:// or rtsps://.")
        return cleaned


class CameraCreate(CameraBase):
    pass


class CameraResponse(CameraBase):
    model_config = ConfigDict(from_attributes=True)

    id: str = Field(..., description="Unique string camera channel identifier.")
    resolution: str = Field("Unknown", description="Reported video stream resolution.")
    fps: int = Field(0, ge=0, description="Measured frames per second stream rate.")
    bitrate: str = Field("0 kbps", description="Measured network stream ingestion rate.")
    device_status: str = Field(
        "pending_rtsp",
        description="Honest connection state: pending_rtsp, connecting, online, offline.",
    )
    gpu_allocated: str = Field("unassigned", description="Assigned hardware execution node.")
    active_tracks: int = Field(0, ge=0, description="Number of active multi-object trackers.")
    feed_url: str = Field("", description="Authenticated WebRTC/HLS stream URL once RTSP ingest is established.")
