"""
HR Chatbot System — FastAPI Application Entry Point.
Production-grade with middleware, logging, and exception handling.
"""

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.core.logging_config import setup_logging
from app.database import init_db, SessionLocal
from app.core.security import hash_password

# ─── Setup structured logging ───
setup_logging()
logger = logging.getLogger("hr_chatbot.app")


# ─── Startup / Shutdown ───

def create_default_admin() -> None:
    """Create a default admin user if none exists."""
    from app.models.user import User

    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.role == "admin").first()
        if not admin:
            admin = User(
                email="admin@hr-chatbot.com",
                full_name="System Administrator",
                hashed_password=hash_password("admin123"),
                role="admin",
            )
            db.add(admin)
            db.commit()
            logger.info("Default admin created: admin@hr-chatbot.com")
        else:
            logger.info(f"Admin exists: {admin.email}")
    except Exception as e:
        logger.error(f"Error creating admin: {e}", exc_info=True)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifecycle: startup → ready → shutdown."""
    logger.info(f"Starting {settings.APP_NAME} v{settings.APP_VERSION}")

    # Initialize database tables
    init_db()
    logger.info("Database initialized")

    # Seed default admin
    create_default_admin()

    # Ensure upload directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    logger.info("Application ready - accepting requests")
    yield
    logger.info("Shutting down gracefully")


# ─── Create Application ───

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "AI-Powered HR Chatbot for automated interview screening, "
        "candidate scoring, and recruitment management."
    ),
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_tags=[
        {"name": "Authentication", "description": "Login, registration, and token management"},
        {"name": "Interview", "description": "Chatbot interview engine operations"},
        {"name": "Candidates", "description": "Candidate CRUD, filtering, and export"},
        {"name": "Scoring", "description": "Multi-factor scoring and ranking"},
        {"name": "Scheduling", "description": "Interview slot and booking management"},
        {"name": "Dashboard", "description": "Overview statistics and analytics"},
        {"name": "Configuration", "description": "System settings and question management"},
    ],
)


# ─── Middleware Stack (order matters: first added = outermost) ───

# 1. CORS — must be outermost for preflight requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID", "Content-Disposition"],
)

# 2. Custom middleware — import after app creation to avoid circular imports
from app.core.middleware import (
    RequestIDMiddleware,
    RequestLoggingMiddleware,
    GlobalExceptionMiddleware,
    RateLimitMiddleware,
)

app.add_middleware(RateLimitMiddleware, max_requests=200, window_seconds=60)
app.add_middleware(GlobalExceptionMiddleware)
app.add_middleware(RequestLoggingMiddleware)
app.add_middleware(RequestIDMiddleware)


# ─── Global Exception Handlers ───

@app.exception_handler(404)
async def not_found_handler(request: Request, exc):
    return JSONResponse(
        status_code=404,
        content={
            "error": "not_found",
            "message": "The requested resource was not found.",
            "path": str(request.url.path),
        },
    )


@app.exception_handler(405)
async def method_not_allowed_handler(request: Request, exc):
    return JSONResponse(
        status_code=405,
        content={
            "error": "method_not_allowed",
            "message": f"Method {request.method} is not allowed for this endpoint.",
        },
    )


@app.exception_handler(422)
async def validation_handler(request: Request, exc):
    return JSONResponse(
        status_code=422,
        content={
            "error": "validation_error",
            "message": "Request data validation failed.",
            "details": getattr(exc, "detail", str(exc)),
        },
    )


# ─── Register API Routes ───

from app.api.auth import router as auth_router
from app.api.interview import router as interview_router
from app.api.candidates import router as candidates_router
from app.api.scoring import router as scoring_router
from app.api.scheduling import router as scheduling_router
from app.api.dashboard import router as dashboard_router
from app.api.config_routes import router as config_router

app.include_router(auth_router, prefix=settings.API_V1_PREFIX)
app.include_router(interview_router, prefix=settings.API_V1_PREFIX)
app.include_router(candidates_router, prefix=settings.API_V1_PREFIX)
app.include_router(scoring_router, prefix=settings.API_V1_PREFIX)
app.include_router(scheduling_router, prefix=settings.API_V1_PREFIX)
app.include_router(dashboard_router, prefix=settings.API_V1_PREFIX)
app.include_router(config_router, prefix=settings.API_V1_PREFIX)


# ─── Root Endpoints ───

@app.get("/", tags=["Health"])
def root():
    """Application info and status."""
    return {
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "status": "running",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", tags=["Health"])
def health():
    """Detailed health check with service status."""
    db_ok = True
    try:
        from sqlalchemy import text
        db = SessionLocal()
        db.execute(text("SELECT 1"))
        db.close()
    except Exception:
        db_ok = False

    return {
        "status": "healthy" if db_ok else "degraded",
        "database": "connected" if db_ok else "disconnected",
        "services": {
            "llm": "openrouter" if settings.OPENROUTER_API_KEY else ("gemini" if settings.GOOGLE_API_KEY else "not_configured"),
            "email": "configured" if settings.SENDGRID_API_KEY else "not_configured",
            "redis": "configured" if settings.REDIS_URL else "not_configured",
        },
        "version": settings.APP_VERSION,
    }
