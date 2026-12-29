from datetime import datetime, timezone
from typing import Any, Dict

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from backend.app.database.database import verify_database_connection
from backend.app.routes.cv import get_pipeline

router = APIRouter(tags=["Health"])


@router.get("/health/live")
async def health_live() -> Dict[str, Any]:
    """Liveness probe confirming the FastAPI process is responsive."""
    return {
        "status": "alive",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    return JSONResponse(status_code=200 if overall_ready else 503, content=payload)


@router.get("/health/ready")
async def health_ready() -> JSONResponse:
    """
    Readiness probe verifying real database and CV model state.
    Never fabricates 'ok' for unchecked or unavailable dependencies.
    """
    db_ok = False
    try:
        db_ok = bool(verify_database_connection())
    except Exception:
        db_ok = False

    cv_status = "unavailable"
    try:
        pipeline = get_pipeline()
        if pipeline.config.tracking_enabled:
            cv_ready = bool(pipeline.tracker and pipeline.tracker.is_ready())
        else:
            cv_ready = bool(pipeline.detector and pipeline.detector.is_ready())
        cv_status = "ok" if cv_ready else "model_unavailable"
    except Exception:
        cv_status = "unavailable"

    overall_ready = db_ok and cv_status == "ok"

    payload = {
        "status": "ready" if overall_ready else "degraded",
        "checks": {
            "api": "ok",
            "database": "ok" if db_ok else "unreachable",
            "cv_engine": cv_status,
        },
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
