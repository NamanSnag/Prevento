"""Sliding-window rate limiter dependency with bounded memory pruning."""

from collections import defaultdict, deque
from collections.abc import Callable
from threading import Lock
from time import monotonic

from fastapi import HTTPException, Request, status

from app.core.config import Settings
from app.core.security import pseudonymize_identifier


class SlidingWindowRateLimiter:
    """In-memory sliding-window rate limiter keyed by hashed client identifier."""

    def __init__(
        self,
        max_requests: int,
        window_seconds: int,
        max_buckets: int = 10_000,
    ) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.max_buckets = max_buckets
        self._events: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()
        self._checks_since_prune = 0

    def _prune_expired_buckets(self, cutoff: float) -> None:
        stale_keys = [
            key
            for key, bucket in self._events.items()
            if not bucket or bucket[-1] <= cutoff
        ]
        for key in stale_keys:
            del self._events[key]
        while len(self._events) > self.max_buckets:
            oldest_key = next(iter(self._events))
            del self._events[oldest_key]

    def check(self, key: str, now: float | None = None) -> int | None:
        """Record an attempt if allowed; return Retry-After seconds if rate-limited."""
        current = monotonic() if now is None else now
        cutoff = current - self.window_seconds
        with self._lock:
            self._checks_since_prune += 1
            if self._checks_since_prune >= 256 or len(self._events) > self.max_buckets:
                self._prune_expired_buckets(cutoff)
                self._checks_since_prune = 0

            bucket = self._events[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                retry_after = max(1, int(self.window_seconds - (current - bucket[0])) + 1)
                return retry_after
            bucket.append(current)
            return None

    def reset(self) -> None:
        """Clear tracked rate-limit buckets."""
        with self._lock:
            self._events.clear()
            self._checks_since_prune = 0


def extract_client_ip(request: Request) -> str:
    """Extract client IP address safely from ASGI connection metadata."""
    return request.client.host if request.client and request.client.host else "unknown"


def rate_limit(scope: str) -> Callable[[Request], None]:
    """Return a FastAPI dependency enforcing rate limits for the given auth scope."""

    def _dependency(request: Request) -> None:
        settings: Settings = request.app.state.settings
        limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
        ip_hash = pseudonymize_identifier(extract_client_ip(request), settings.AUDIT_HASH_KEY)
        retry_after = limiter.check(f"{scope}:{ip_hash}")
        if retry_after is not None:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many authentication requests. Please retry later.",
                headers={"Retry-After": str(retry_after)},
            )

    return _dependency
