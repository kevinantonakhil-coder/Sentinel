from fastapi import APIRouter

from ...core.config import settings
from .entities import router as entities_router
from .events import router as events_router
from .relationships import router as relationships_router

api_router = APIRouter(prefix="/api/v1")


@api_router.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": settings.app_name}


api_router.include_router(events_router)
api_router.include_router(entities_router)
api_router.include_router(relationships_router)
