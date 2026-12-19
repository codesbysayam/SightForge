# ==============================================================================
# vision_engine/config/__init__.py - AI Engine Package Configuration
# ==============================================================================

from vision_engine.config.ai_settings import CentralizedAIConfig, ai_settings


class AIConfigWrapper:
    """Provides backward-compatible uppercase and lowercase attribute access to ai_settings."""

    @property
    def MODEL_NAME(self) -> str:
        return ai_settings.model_name

    @property
    def WEIGHTS_DIR(self) -> str:
        return ai_settings.weights_dir

    @property
    def MODEL_VERSION(self) -> str:
        return ai_settings.model_version

    @property
    def CONFIDENCE_THRESHOLD(self) -> float:
        return ai_settings.confidence_threshold

    @property
    def IOU_THRESHOLD(self) -> float:
        return ai_settings.iou_threshold

    @property
    def DEVICE_PREFERENCE(self) -> str:
        return ai_settings.device_preference

    @property
    def USE_HALF_PRECISION(self) -> bool:
        return ai_settings.use_half_precision

    @property
    def TARGET_WIDTH(self) -> int:
        return ai_settings.target_width

    @property
    def TARGET_HEIGHT(self) -> int:
        return ai_settings.target_height

    @property
    def TARGET_FPS(self) -> int:
        return ai_settings.target_fps

    @property
    def MAX_CONCURRENT_STREAMS(self) -> int:
        return ai_settings.max_concurrent_streams

    @property
    def RECONNECT_DELAY_SECONDS(self) -> int:
        return ai_settings.reconnect_delay_seconds

    @property
    def INFERENCE_QUEUE_CAPACITY(self) -> int:
        return ai_settings.inference_queue_capacity


ai_config = AIConfigWrapper()

__all__ = ["CentralizedAIConfig", "ai_settings", "ai_config"]
