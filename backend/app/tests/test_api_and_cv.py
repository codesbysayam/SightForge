"""Unit tests for SIGHTFORGE backend camera registry, CV truthfulness, and production config."""

import asyncio
import numpy as np
import pytest
from pydantic import ValidationError

from backend.app.core.config import Settings
from backend.app.cv.config import CVConfig
from backend.app.cv.pipeline import CVPipeline
from backend.app.routes.camera import (
    IN_MEMORY_CAM_REGISTRY,
    delete_camera,
    list_cameras,
    register_camera,
)
from backend.app.schemas.camera import CameraCreate


def test_camera_registry_starts_without_mock_fleet() -> None:
    IN_MEMORY_CAM_REGISTRY.clear()
    cameras = asyncio.run(list_cameras())
    assert cameras == []


def test_camera_registration_validates_rtsp_and_reports_pending_state() -> None:
    IN_MEMORY_CAM_REGISTRY.clear()

    with pytest.raises(ValidationError):
        CameraCreate(name="Invalid Camera", rtsp_url="https://example.com/fake.jpg")

    payload = CameraCreate(
        name="North Gate",
        rtsp_url="rtsp://192.168.10.25:554/stream1",
        location="Gate North",
    )
    created = asyncio.run(register_camera(payload))

    assert created.device_status == "pending_rtsp"
    assert created.is_active is False
    assert created.fps == 0
    assert created.bitrate == "0 kbps"
    assert created.gpu_allocated == "unassigned"
    assert created.feed_url == ""

    asyncio.run(delete_camera(created.id))
    assert asyncio.run(list_cameras()) == []


def test_cv_pipeline_raises_model_unavailable_instead_of_empty_room() -> None:
    cfg = CVConfig(
        person_model="nonexistent/yolov8n.pt",
        pose_model="nonexistent/yolov8n-pose.pt",
        tracking_enabled=True,
        pose_enabled=False,
        device="cpu",
    )
    pipeline = CVPipeline(cfg)
    dummy_frame = np.zeros((240, 320, 3), dtype=np.uint8)

    with pytest.raises(RuntimeError, match="MODEL_UNAVAILABLE"):
        pipeline.process_frame(dummy_frame, camera_id="CAM-TEST")


def test_production_settings_reject_placeholder_secrets() -> None:
    with pytest.raises(ValidationError):
        Settings(APP_ENV="production")

    valid = Settings(
        APP_ENV="production",
        DEBUG=False,
        SECRET_KEY="a" * 40,
        POSTGRES_PASSWORD="StrongUniquePassword_2026!",
    )
    assert valid.APP_ENV == "production"

def test_production_settings_reject_debug_mode() -> None:
    with pytest.raises(ValidationError):
        Settings(
            APP_ENV="production",
            DEBUG=True,
            SECRET_KEY="a" * 40,
            POSTGRES_PASSWORD="StrongUniquePassword_2026!",
        )


def test_production_settings_reject_short_secret_key() -> None:
    with pytest.raises(ValidationError):
        Settings(
            APP_ENV="production",
            DEBUG=False,
            SECRET_KEY="too-short",
            POSTGRES_PASSWORD="StrongUniquePassword_2026!",
        )


def test_production_settings_reject_missing_database_password() -> None:
    with pytest.raises(ValidationError):
        Settings(
            APP_ENV="production",
            DEBUG=False,
            SECRET_KEY="a" * 40,
        )
