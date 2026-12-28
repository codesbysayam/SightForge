import math
import os
import time
from typing import Dict, List, Optional

import numpy as np

from .config import CVConfig
from .detector import PersonDetector
from .pose import PoseDetector
from .schemas import CVFrameResult, Detection, PersonPose
from .tracker import PersonTracker


def _is_valid_detection(det: Detection) -> bool:
    coords = (det.x1, det.y1, det.x2, det.y2, det.confidence)
    if not all(isinstance(v, (int, float)) and math.isfinite(v) for v in coords):
        return False
    return det.x2 > det.x1 and det.y2 > det.y1


class CVPipeline:
    def __init__(self, config: Optional[CVConfig] = None):
        self.config = config or CVConfig()
        self.detector = PersonDetector(
            model_path=self.config.person_model,
            confidence=self.config.confidence,
            iou=self.config.iou,
            device=self.config.device,
        )
        self.pose: Optional[PoseDetector] = None
        if self.config.pose_enabled:
            self.pose = PoseDetector(
                model_path=self.config.pose_model,
                confidence=self.config.confidence,
                iou=self.config.iou,
                keypoint_confidence=self.config.keypoint_confidence,
                device=self.config.device,
            )

        self._trackers_by_camera: Dict[str, PersonTracker] = {}
        self._frame_counters_by_camera: Dict[str, int] = {}
        self.tracker: Optional[PersonTracker] = None
        if self.config.tracking_enabled:
            default_tracker = self._create_tracker()
            self._trackers_by_camera["default"] = default_tracker
            self.tracker = default_tracker

    def _create_tracker(self) -> PersonTracker:
        return PersonTracker(
            model_path=self.config.person_model,
            confidence=self.config.confidence,
            iou=self.config.iou,
            device=self.config.device,
        )

    def get_tracker_for_camera(self, camera_id: str) -> PersonTracker:
        key = (camera_id or "default").strip() or "default"
        if key not in self._trackers_by_camera:
            self._trackers_by_camera[key] = self._create_tracker()
        return self._trackers_by_camera[key]

    def _next_frame_id(self, camera_key: str, explicit_frame_id: Optional[int] = None) -> int:
        if explicit_frame_id is not None and explicit_frame_id > 0:
            self._frame_counters_by_camera[camera_key] = max(
                self._frame_counters_by_camera.get(camera_key, 0),
                explicit_frame_id,
            )
            return explicit_frame_id
        next_id = self._frame_counters_by_camera.get(camera_key, 0) + 1
        self._frame_counters_by_camera[camera_key] = next_id
        return next_id

    def set_thresholds(self, confidence: float, iou: float) -> None:
        self.config.confidence = confidence
        self.config.iou = iou
        if self.detector:
            self.detector.set_thresholds(confidence=confidence, iou=iou)
        for tracker in self._trackers_by_camera.values():
            tracker.set_thresholds(confidence=confidence, iou=iou)
        if self.pose:
            self.pose.set_thresholds(confidence=confidence, iou=iou)

    def reset_tracker(self, camera_id: Optional[str] = None) -> List[str]:
        """Reset persistent tracker state for one camera or all cameras."""
        if camera_id:
            key = camera_id.strip()
            tracker = self._trackers_by_camera.get(key)
            self._frame_counters_by_camera.pop(key, None)
            if tracker is not None:
                tracker.reset()
                return [key]
            return []

        reset_keys: List[str] = []
        for key, tracker in self._trackers_by_camera.items():
            tracker.reset()
            reset_keys.append(key)
        self._frame_counters_by_camera.clear()
        return reset_keys

    def process_frame(
        self,
        frame: np.ndarray,
        camera_id: str = "default",
        frame_id: Optional[int] = None,
    ) -> CVFrameResult:
        t0 = time.perf_counter()
        stream_key = (camera_id or "default").strip() or "default"
        resolved_frame_id = self._next_frame_id(stream_key, frame_id)

        if frame is None or frame.size == 0:
            return CVFrameResult(
                stream_id=stream_key,
                frame_id=resolved_frame_id,
                frame_width=0,
                frame_height=0,
                timestamp=time.time(),
                inference_ms=0.0,
                person_count=0,
                tracked_person_count=0,
                model=os.path.basename(self.config.person_model),
                device=self.config.device,
            )

        height, width = frame.shape[:2]

        raw_detections: List[Detection] = []
        if self.config.tracking_enabled:
            tracker = self.get_tracker_for_camera(stream_key)
            if not tracker.is_ready():
                raise RuntimeError(
                    f"MODEL_UNAVAILABLE: Tracking is enabled but ByteTrack model "
                    f"'{os.path.basename(self.config.person_model)}' is not loaded "
                    f"({tracker.load_error or 'weights unavailable'})."
                )
            raw_detections = tracker.track(frame)
        else:
            if not self.detector.is_ready():
                raise RuntimeError(
                    f"MODEL_UNAVAILABLE: Person detector model "
                    f"'{os.path.basename(self.config.person_model)}' is not loaded "
                    f"({self.detector.load_error or 'weights unavailable'})."
                )
            raw_detections = self.detector.detect(frame)

        detections = [det for det in raw_detections if _is_valid_detection(det)]

        poses: List[PersonPose] = []
        if self.config.pose_enabled and self.pose and self.pose.is_ready():
            poses = self.pose.detect(frame)

        t1 = time.perf_counter()
        inference_ms = round((t1 - t0) * 1000.0, 2)

        person_detections = [
            d for d in detections if d.class_name.strip().lower() == "person"
        ]
        person_count = len(person_detections)
        tracked_count = len(
            {d.track_id for d in person_detections if d.track_id is not None}
        )

        return CVFrameResult(
            stream_id=stream_key,
            frame_id=resolved_frame_id,
            frame_width=width,
            frame_height=height,
            timestamp=time.time(),
            inference_ms=inference_ms,
            person_count=person_count,
            tracked_person_count=tracked_count,
            detections=detections,
            poses=poses,
            faces=[],
            model=os.path.basename(self.config.person_model),
            device=self.config.device,
        )
