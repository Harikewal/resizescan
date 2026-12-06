"""Security headers middleware, origin check, and bounded rate limiter."""

import time
from collections import defaultdict, deque
from urllib.parse import urlparse
from fastapi import HTTPException, Request
from starlette.middleware.base import BaseHTTPMiddleware
from app.config import settings


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Enforce strict CSP and browser hardening headers on every response."""

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' https://static.cloudflareinsights.com; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' blob: data:; "
            "connect-src 'self' ws: wss:  https://cloudflareinsights.com; "
            "font-src 'self'; "
            "object-src 'none'; "
            "base-uri 'self'; "
            "frame-ancestors 'none'; "
            "form-action 'self'"
        )
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["X-Permitted-Cross-Domain-Policies"] = "none"
        response.headers["Permissions-Policy"] = (
            "camera=(self), microphone=(), geolocation=(), payment=()"
        )
        if settings.ENVIRONMENT == "production":
            response.headers["Strict-Transport-Security"] = (
                "max-age=31536000; includeSubDomains"
            )
        if request.url.path.startswith("/static/") and response.status_code == 200:
            response.headers.setdefault("Cache-Control", "public, max-age=86400")
        return response


class SimpleRateLimiter:
    """Bounded sliding-window rate limiter to protect POST / AI / Payment endpoints."""

    def __init__(self, max_requests: int = 15, window_seconds: int = 60, max_keys: int = 5000):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.max_keys = max_keys
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def is_allowed(self, key: str) -> bool:
        now = time.monotonic()
        if key not in self._hits and len(self._hits) >= self.max_keys:
            # Evict stale keys first to prevent unbounded memory growth
            stale = [
                k for k, q in self._hits.items()
                if not q or now - q[-1] > self.window_seconds
            ]
            for k in stale:
                del self._hits[k]
            if len(self._hits) >= self.max_keys:
                self._hits.pop(next(iter(self._hits)))

        bucket = self._hits[key]
        while bucket and now - bucket[0] > self.window_seconds:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            return False
        bucket.append(now)
        return True


post_rate_limiter = SimpleRateLimiter(max_requests=15, window_seconds=60)


def enforce_rate_limit(request: Request) -> None:
    """Raise HTTP 429 if client exceeds request quota."""
    client_ip = request.client.host if request.client else "unknown"
    if not post_rate_limiter.is_allowed(client_ip):
        raise HTTPException(
            status_code=429,
            detail="Too many requests. Please wait a minute and try again.",
        )


def verify_same_origin(request: Request) -> None:
    """Reject cross-origin form/API POSTs when an Origin header is supplied."""
    origin = request.headers.get("origin")
    if not origin:
        return
    origin_host = urlparse(origin).netloc.lower()
    req_host = (request.headers.get("host") or "").lower()
    if origin_host and req_host and origin_host != req_host:
        raise HTTPException(status_code=403, detail="Cross-origin request blocked.")
