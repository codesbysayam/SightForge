"""Contract tests for the standalone health and readiness endpoints."""

from unittest.mock import Mock

from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.routes import health


def test_liveness_endpoint_is_independent_of_downstream_dependencies() -> None:
    original_db = health.verify_database_connection
    original_pipeline = health.get_pipeline
    health.verify_database_connection = Mock(side_effect=AssertionError("must not be called"))
    health.get_pipeline = Mock(side_effect=AssertionError("must not be called"))
    try:
        with TestClient(app) as client:
            response = client.get("/health/live")
        assert response.status_code == 200
        body = response.json()
        assert body["status"] == "alive"
        assert body["timestamp"]
    finally:
        health.verify_database_connection = original_db
        health.get_pipeline = original_pipeline


def test_readiness_reports_degraded_when_database_is_unreachable(monkeypatch) -> None:
    monkeypatch.setattr(health, "verify_database_connection", lambda: False)
    pipeline = Mock()
    pipeline.config.tracking_enabled = False
    pipeline.detector.is_ready.return_value = True
    monkeypatch.setattr(health, "get_pipeline", lambda: pipeline)

    with TestClient(app) as client:
        response = client.get("/health/ready")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "degraded"
    assert body["checks"]["database"] == "unreachable"
    assert body["checks"]["cv_engine"] == "ok"


def test_readiness_reports_degraded_when_tracking_engine_is_not_ready(monkeypatch) -> None:
    monkeypatch.setattr(health, "verify_database_connection", lambda: True)
    pipeline = Mock()
    pipeline.config.tracking_enabled = True
    pipeline.tracker.is_ready.return_value = False
    monkeypatch.setattr(health, "get_pipeline", lambda: pipeline)

    with TestClient(app) as client:
        response = client.get("/health/ready")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "degraded"
    assert body["checks"]["database"] == "ok"
    assert body["checks"]["cv_engine"] == "model_unavailable"


def test_readiness_contains_only_explicit_dependency_statuses(monkeypatch) -> None:
    monkeypatch.setattr(health, "verify_database_connection", lambda: True)
    pipeline = Mock()
    pipeline.config.tracking_enabled = False
    pipeline.detector.is_ready.return_value = True
    monkeypatch.setattr(health, "get_pipeline", lambda: pipeline)

    with TestClient(app) as client:
        response = client.get("/health/ready")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ready"
    assert body["checks"] == {
        "api": "ok",
        "database": "ok",
        "cv_engine": "ok",
    }
    assert body["timestamp"]
