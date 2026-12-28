"""Regression tests for the backend person-tracking adapter.

These tests use a tiny fake Ultralytics result so they do not download model
weights or require a GPU. They verify the adapter's output contract only.
"""
from __future__ import annotations

from types import SimpleNamespace

import numpy as np

from backend.app.cv.tracker import PersonTracker


class _Tensor:
    def __init__(self, value: np.ndarray) -> None:
        self._value = value
    def cpu(self) -> "_Tensor":
        return self
    def numpy(self) -> np.ndarray:
        return self._value


class _FakeBoxes:
    def __init__(self, xyxy: list[list[float]], confidence: list[float],
                 class_ids: list[int], track_ids: list[int] | None = None) -> None:
        self.xyxy = _Tensor(np.asarray(xyxy, dtype=float).reshape((-1, 4)))
        self.conf = _Tensor(np.asarray(confidence, dtype=float))
        self.cls = _Tensor(np.asarray(class_ids, dtype=float))
        self.id = _Tensor(np.asarray(track_ids, dtype=float)) if track_ids is not None else None
    def __len__(self) -> int:
        return len(self.conf.numpy())


class _FakeModel:
    def __init__(self, boxes: _FakeBoxes) -> None:
        self.boxes = boxes
        self.calls: list[dict[str, object]] = []
    def track(self, **kwargs: object) -> list[SimpleNamespace]:
        self.calls.append(kwargs)
        return [SimpleNamespace(boxes=self.boxes)]


def _tracker(boxes: _FakeBoxes) -> tuple[PersonTracker, _FakeModel]:
    tracker = PersonTracker.__new__(PersonTracker)
    model = _FakeModel(boxes)
    tracker.model_path = "test-model.pt"
    tracker.confidence = 0.4
    tracker.iou = 0.5
    tracker.device = "cpu"
    tracker.tracker_type = "bytetrack.yaml"
    tracker.model = model
    tracker.is_loaded = True
    tracker.load_error = None
    tracker.person_class_id = 0
    return tracker, model


def test_empty_frame_returns_no_detections_without_running_model() -> None:
    tracker, model = _tracker(_FakeBoxes([], [], []))
    result = tracker.track(np.empty((0, 0, 3), dtype=np.uint8))
    assert result == []
    assert model.calls == []


def test_tracker_filters_non_person_classes_and_clamps_boxes_to_frame() -> None:
    boxes = _FakeBoxes(
        xyxy=[[-10, 5, 120, 90], [10, 10, 40, 50]],
        confidence=[0.91, 0.88], class_ids=[0, 2], track_ids=[17, 29],
    )
    tracker, model = _tracker(boxes)
    detections = tracker.track(np.zeros((80, 100, 3), dtype=np.uint8))
    assert len(detections) == 1
    detection = detections[0]
    assert detection.class_id == 0
    assert detection.class_name == "person"
    assert detection.track_id == 17
    assert (detection.x1, detection.y1, detection.x2, detection.y2) == (0.0, 5.0, 100.0, 80.0)
    assert (detection.x1_norm, detection.y1_norm, detection.x2_norm, detection.y2_norm) == (0.0, 5 / 80, 1.0, 1.0)
    assert model.calls[0]["persist"] is True
    assert model.calls[0]["conf"] == 0.4
    assert model.calls[0]["iou"] == 0.5


def test_tracker_returns_person_detection_when_track_id_is_unavailable() -> None:
    boxes = _FakeBoxes([[12, 8, 42, 68]], [0.76], [0])
    tracker, _ = _tracker(boxes)
    detections = tracker.track(np.zeros((100, 100, 3), dtype=np.uint8))
    assert len(detections) == 1
    assert detections[0].track_id is None
    assert detections[0].class_name == "person"
    assert detections[0].confidence == 0.76
