"""
SIGHTFORGE Computer Vision Engine
Core package for real-time person detection, human pose keypoints, and tracking.
"""

from .config import CVConfig
from .detector import PersonDetector
from .pipeline import CVPipeline
from .pose import PoseDetector
from .schemas import CVFrameResult, Detection, Keypoint, PersonPose
from .tracker import PersonTracker

__all__ = [
    "CVConfig",
    "PersonDetector",
    "PoseDetector",
    "PersonTracker",
    "CVPipeline",
    "Detection",
    "Keypoint",
    "PersonPose",
    "CVFrameResult",
]
