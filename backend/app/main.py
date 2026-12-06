"""FastAPI application factory for Health Track backend modular monolith."""

import logging
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import Engine, text
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import build_engine, build_session_factory, get_db
from app.core.logging import configure_logging
from app.core.rate_limit import SlidingWindowRateLimiter
from app.modules.auth.router import router as auth_router
from app.modules.identity.router import router as identity_router
from app.modules.profiles.router import router as profiles_router

logger = logging.getLogger(__name__)

_OPENAPI_TAGS = [
    {"name": "health", "description": "Service liveness and PostgreSQL connectivity checks."},
    {
        "name": "auth",
        "description": "Email/password auth, Google OAuth 2.0 (PKCE), refresh token rotation, and session revocation.",
    },
    {"name": "users", "description": "Authenticated user identity and soft-delete lifecycle."},
    {"name": "profiles", "description": "Authenticated user wellness profile and daily targets."},
]


def create_app(
    settings: Settings | None = None,
    engine: Engine | None = None,
) -> FastAPI:
    """Build and configure the Health Track FastAPI application."""
    cfg = settings or get_settings()
    configure_logging(cfg.LOG_LEVEL)

    db_engine = engine or build_engine(cfg)
    owns_engine = engine is None

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        yield
        if owns_engine:
            db_engine.dispose()

    docs_enabled = cfg.ENABLE_DOCS and cfg.ENVIRONMENT != "production"

    app = FastAPI(
        title=cfg.APP_NAME,
        summary="Health Track (Prevento) backend API",
        description=(
            "Modular monolith API for authentication, user identity, HIPAA-aligned audit logging, "
            "and personal wellness profiles. Use **Authorize** with a Bearer JWT `access_token` "
            "from `/api/v1/auth/login` or `/api/v1/auth/register`."
        ),
        version="0.1.0",
        openapi_tags=_OPENAPI_TAGS,
        openapi_url="/openapi.json" if docs_enabled else None,
        docs_url="/docs" if docs_enabled else None,
        redoc_url="/redoc" if docs_enabled else None,
        swagger_ui_parameters={"persistAuthorization": True, "displayRequestDuration": True},
        lifespan=lifespan,
    )

    app.state.settings = cfg
    app.state.engine = db_engine
    app.state.session_factory = build_session_factory(db_engine)
    app.state.rate_limiter = SlidingWindowRateLimiter(
        max_requests=cfg.AUTH_RATE_LIMIT_REQUESTS,
        window_seconds=cfg.AUTH_RATE_LIMIT_WINDOW_SECONDS,
    )

    app.add_middleware(TrustedHostMiddleware, allowed_hosts=cfg.TRUSTED_HOSTS)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.CORS_ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        logger.error("Unhandled application error: %s", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Internal server error."},
        )

    @app.get("/health", tags=["health"])
    def health_check(db: Annotated[Session, Depends(get_db)]) -> dict[str, str]:
        try:
            db.execute(text("SELECT 1"))
        except Exception as exc:
            logger.warning("Health check database probe failed: %s", type(exc).__name__)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database unavailable.",
            ) from exc
        return {"status": "ok"}

    app.include_router(auth_router)
    app.include_router(identity_router)
    app.include_router(profiles_router)

    # Future health tracking modules (meals, hydration, steps_activity, sleep,
    # period, nutrition, weight, exercise) register routers here using
    # get_current_active_user and ensure_owner from app.modules.authz.

    return app


app = create_app()
