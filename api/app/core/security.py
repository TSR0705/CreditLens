"""Security middlewares and optional API-key protection for CreditLens API."""

from collections import deque
import hmac
import logging
import threading
import time
from typing import Deque, Dict

from fastapi import Header, HTTPException, Request, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from api.app.core.config import (
    API_AUTH_KEY,
    ENVIRONMENT,
    MAX_REQUEST_BODY_BYTES,
    RATE_LIMIT_ENABLED,
    RATE_LIMIT_GENERAL_PER_MIN,
    RATE_LIMIT_INFERENCE_PER_MIN,
)

logger = logging.getLogger("CreditLensSecurity")

_INFERENCE_PREFIXES = ("/api/applicants/predict-risk",)
_INFERENCE_SUFFIXES = ("/score",)
_EXEMPT_PATHS = {"/api/health", "/api/health/ready", "/"}


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def _is_inference_path(path: str) -> bool:
    return path in _INFERENCE_PREFIXES or (path.startswith("/api/applicants/") and path.endswith(_INFERENCE_SUFFIXES))


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach baseline HTTP security headers to all API responses."""

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        response.headers.setdefault("X-XSS-Protection", "0")
        if ENVIRONMENT == "production":
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return response


class RequestSizeLimitMiddleware(BaseHTTPMiddleware):
    """Reject oversized HTTP request bodies before JSON parsing."""

    def __init__(self, app, max_bytes: int = MAX_REQUEST_BODY_BYTES):
        super().__init__(app)
        self.max_bytes = max_bytes

    async def dispatch(self, request: Request, call_next):
        if request.method in ("POST", "PUT", "PATCH"):
            cl_header = request.headers.get("content-length")
            if cl_header:
                try:
                    content_length = int(cl_header)
                except ValueError:
                    return JSONResponse(status_code=400, content={"detail": "Invalid Content-Length header"})
                if content_length > self.max_bytes:
                    return JSONResponse(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        content={"detail": f"Request body exceeds maximum allowed size ({self.max_bytes} bytes)."},
                    )
            else:
                body = await request.body()
                if len(body) > self.max_bytes:
                    return JSONResponse(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        content={"detail": f"Request body exceeds maximum allowed size ({self.max_bytes} bytes)."},
                    )
        return await call_next(request)


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Thread-safe in-memory sliding-window rate limiter (60s window).

    Note: Per-instance limiter suitable for single-container deployments.
    Multi-replica deployments should enforce global limits at the edge/API gateway.
    """

    def __init__(
        self,
        app,
        window_seconds: int = 60,
        inference_limit: int = RATE_LIMIT_INFERENCE_PER_MIN,
        general_limit: int = RATE_LIMIT_GENERAL_PER_MIN,
        max_tracked_keys: int = 10_000,
    ):
        super().__init__(app)
        self.window_seconds = window_seconds
        self.inference_limit = inference_limit
        self.general_limit = general_limit
        self.max_tracked_keys = max_tracked_keys
        self._lock = threading.Lock()
        self._buckets: Dict[str, Deque[float]] = {}

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()

    async def dispatch(self, request: Request, call_next):
        if (
            not RATE_LIMIT_ENABLED
            or request.method == "OPTIONS"
            or request.url.path in _EXEMPT_PATHS
        ):
            return await call_next(request)

        is_inf = _is_inference_path(request.url.path)
        limit = self.inference_limit if is_inf else self.general_limit
        if limit <= 0:
            return await call_next(request)

        ip = _client_ip(request)
        bucket_key = f"{'inf' if is_inf else 'gen'}:{ip}"
        now = time.monotonic()
        cutoff = now - self.window_seconds

        with self._lock:
            if bucket_key not in self._buckets and len(self._buckets) >= self.max_tracked_keys:
                # Evict oldest idle bucket to bound memory
                stale_key = next(iter(self._buckets))
                self._buckets.pop(stale_key, None)

            dq = self._buckets.setdefault(bucket_key, deque())
            while dq and dq[0] <= cutoff:
                dq.popleft()

            if len(dq) >= limit:
                retry_after = max(1, int(self.window_seconds - (now - dq[0])) + 1)
                logger.warning("Rate limit exceeded for %s on %s (%d/%ds)", bucket_key, request.url.path, limit, self.window_seconds)
                return JSONResponse(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    content={"detail": "Rate limit exceeded. Please wait before retrying."},
                    headers={"Retry-After": str(retry_after)},
                )

            dq.append(now)

        return await call_next(request)


def verify_optional_api_key(x_api_key: str | None = Header(default=None, alias="X-API-Key")) -> None:
    """Enforce X-API-Key header on protected endpoints ONLY when API_AUTH_KEY is configured."""
    if not API_AUTH_KEY:
        return
    if not x_api_key or not hmac.compare_digest(x_api_key, API_AUTH_KEY):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid API key.",
        )
