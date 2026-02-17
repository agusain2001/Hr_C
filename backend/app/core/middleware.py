"""
Middleware for request tracking, logging, and exception handling.
"""

import time
import uuid
import logging
import traceback
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response, JSONResponse
from fastapi import HTTPException
from pydantic import ValidationError

logger = logging.getLogger("hr_chatbot.middleware")


class RequestIDMiddleware(BaseHTTPMiddleware):
    """Attach a unique request ID to every request for tracing."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        request_id = request.headers.get("X-Request-ID", str(uuid.uuid4())[:8])
        request.state.request_id = request_id

        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        return response


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    """Log every request with method, path, status, and duration."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        start = time.perf_counter()
        method = request.method
        path = request.url.path
        client_ip = request.client.host if request.client else "unknown"
        req_id = getattr(request.state, "request_id", "???")

        # Skip noisy endpoints
        if path in ("/health", "/favicon.ico"):
            return await call_next(request)

        try:
            response = await call_next(request)
        except Exception as exc:
            duration = (time.perf_counter() - start) * 1000
            logger.error(
                f"[{req_id}] {method} {path} → 500 ({duration:.0f}ms) ip={client_ip} error={exc!r}"
            )
            raise

        duration = (time.perf_counter() - start) * 1000
        status = response.status_code

        log_fn = logger.info if status < 400 else (logger.warning if status < 500 else logger.error)
        log_fn(f"[{req_id}] {method} {path} → {status} ({duration:.0f}ms) ip={client_ip}")

        return response


class GlobalExceptionMiddleware(BaseHTTPMiddleware):
    """Catch all unhandled exceptions and return structured JSON errors."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        req_id = getattr(request.state, "request_id", "???")

        try:
            return await call_next(request)

        except HTTPException:
            # Let FastAPI handle HTTP exceptions normally
            raise

        except ValidationError as exc:
            logger.warning(f"[{req_id}] Validation error: {exc.error_count()} issues")
            return JSONResponse(
                status_code=422,
                content={
                    "error": "validation_error",
                    "message": "Request validation failed",
                    "details": exc.errors(),
                    "request_id": req_id,
                },
            )

        except PermissionError as exc:
            logger.warning(f"[{req_id}] Permission denied: {exc}")
            return JSONResponse(
                status_code=403,
                content={
                    "error": "forbidden",
                    "message": str(exc) or "Permission denied",
                    "request_id": req_id,
                },
            )

        except FileNotFoundError as exc:
            logger.warning(f"[{req_id}] File not found: {exc}")
            return JSONResponse(
                status_code=404,
                content={
                    "error": "not_found",
                    "message": str(exc) or "Resource not found",
                    "request_id": req_id,
                },
            )

        except ValueError as exc:
            logger.warning(f"[{req_id}] Value error: {exc}")
            return JSONResponse(
                status_code=400,
                content={
                    "error": "bad_request",
                    "message": str(exc),
                    "request_id": req_id,
                },
            )

        except Exception as exc:
            logger.critical(
                f"[{req_id}] Unhandled exception: {exc!r}\n{traceback.format_exc()}"
            )
            return JSONResponse(
                status_code=500,
                content={
                    "error": "internal_server_error",
                    "message": "An unexpected error occurred. Please try again later.",
                    "request_id": req_id,
                },
            )


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Simple in-memory rate limiting by IP address."""

    def __init__(self, app, max_requests: int = 100, window_seconds: int = 60):
        super().__init__(app)
        self.max_requests = max_requests
        self.window = window_seconds
        self._requests: dict[str, list[float]] = {}

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        # Only rate-limit API endpoints
        if not request.url.path.startswith("/api/"):
            return await call_next(request)

        client_ip = request.client.host if request.client else "unknown"
        now = time.time()

        # Clean old entries
        if client_ip in self._requests:
            self._requests[client_ip] = [
                t for t in self._requests[client_ip] if now - t < self.window
            ]
        else:
            self._requests[client_ip] = []

        if len(self._requests[client_ip]) >= self.max_requests:
            logger.warning(f"Rate limit exceeded for {client_ip}")
            return JSONResponse(
                status_code=429,
                content={
                    "error": "rate_limited",
                    "message": f"Too many requests. Max {self.max_requests} per {self.window}s.",
                    "retry_after": self.window,
                },
                headers={"Retry-After": str(self.window)},
            )

        self._requests[client_ip].append(now)
        return await call_next(request)
