"""Tests for sliding-window rate limiting and bounded memory pruning."""

from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.core.config import Settings
from app.core.rate_limit import SlidingWindowRateLimiter
from app.main import create_app


def test_login_and_logout_rate_limits_enforced(tmp_path: Path, db_engine: Engine) -> None:
    strict_settings = Settings(
        ENVIRONMENT="test",
        DATABASE_URL=f"sqlite:///{tmp_path / 'rl.db'}",
        POSTGRES_SSL_MODE="",
        AUTH_RATE_LIMIT_REQUESTS=3,
        AUTH_RATE_LIMIT_WINDOW_SECONDS=60,
        TRUSTED_HOSTS=["testserver", "localhost"],
    )
    rl_app = create_app(settings=strict_settings, engine=db_engine)
    with TestClient(rl_app) as rl_client:
        for _ in range(3):
            res = rl_client.post(
                "/api/v1/auth/login",
                json={"email": "nobody@example.com", "password": "wrong"},
            )
            assert res.status_code == 401

        blocked = rl_client.post(
            "/api/v1/auth/login",
            json={"email": "nobody@example.com", "password": "wrong"},
        )
        assert blocked.status_code == 429
        assert int(blocked.headers["Retry-After"]) >= 1

        for _ in range(3):
            assert (
                rl_client.post(
                    "/api/v1/auth/logout",
                    json={"refresh_token": "x" * 24},
                ).status_code
                == 204
            )
        blocked_logout = rl_client.post(
            "/api/v1/auth/logout",
            json={"refresh_token": "x" * 24},
        )
        assert blocked_logout.status_code == 429


def test_rate_limiter_prunes_stale_buckets_and_caps_memory() -> None:
    limiter = SlidingWindowRateLimiter(max_requests=2, window_seconds=10, max_buckets=5)
    for i in range(20):
        limiter.check(f"k:{i}", now=float(i * 20))
    assert len(limiter._events) <= 5
