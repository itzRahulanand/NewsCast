from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import meta
from app.config import get_settings
from app.errors import register_error_handlers


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="NewsCast API", version="0.1.0")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )
    register_error_handlers(app)
    app.include_router(meta.router, prefix="/api/v1")
    return app


app = create_app()
