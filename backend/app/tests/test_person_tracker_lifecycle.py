"""Lifecycle and failure-path regression tests for PersonTracker."""

from types import SimpleNamespace

import numpy as np
import pytest

from backend.app.cv.tracker import PersonTracker


def _unavailable_tracker() -> PersonTracker:
    tracker = PersonTracker.__new__(PersonTracker)
    tracker.model_path = "missing-weights.pt"
    tracker.confidence = 0.35
    tracker.iou = 0.45
    tracker.device = "cpu"
    tracker.tracker_type = "bytetrack.yaml"
    tracker.model = None
    tracker.is_loaded = False
    tracker.load_error = "weights not found"
    tracker.person_class_id = 0
    return tracker


def test_unavailable_model_raises_explicit_error_instead_of_returning_empty_scene() -> None:
    tracker = _unavailable_tracker()

    with pytest.raises(RuntimeError, match="MODEL_UNAVAILABLE"):
        tracker.track(np.zeros((32, 32, 3), dtype=np.uint8))


def test_empty_result_boxes_return_no_detections() -> None:
    tracker = PersonTracker.__new__(PersonTracker)
    tracker.model_path = "test-model.pt"
    tracker.confidence = 0.35
    tracker.iou = 0.45
    tracker.device = "cpu"
    tracker.tracker_type = "bytetrack.yaml"
    tracker.model = SimpleNamespace(
        track=lambda **_: [SimpleNamespace(boxes=None)]
    )
    tracker.is_loaded = True
    tracker.load_error = None
    tracker.person_class_id = 0

    assert tracker.track(np.zeros((32, 32, 3), dtype=np.uint8)) == []


def test_reset_clears_ultralytics_predictor_state() -> None:
    tracker = PersonTracker.__new__(PersonTracker)
    predictor = object()
    tracker.model = SimpleNamespace(predictor=predictor)
    tracker.is_loaded = True

    tracker.reset()

    assert tracker.model.predictor is None


def test_reset_is_safe_when_model_has_not_loaded() -> None:
    tracker = _unavailable_tracker()

    tracker.reset()

    assert tracker.model is None
