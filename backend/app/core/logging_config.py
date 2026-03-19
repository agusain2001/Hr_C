"""
Structured logging configuration for the HR Chatbot System.
"""

import sys
import logging
from app.config import settings


def setup_logging() -> None:
    """Configure structured logging for the entire application."""
    log_level = getattr(settings, "LOG_LEVEL", "INFO").upper()

    # Root logger
    root = logging.getLogger()
    root.setLevel(log_level)

    # Remove default handlers
    for handler in root.handlers[:]:
        root.removeHandler(handler)

    # Console handler with structured format
    console = logging.StreamHandler(sys.stdout)
    console.setLevel(log_level)

    formatter = logging.Formatter(
        fmt="%(asctime)s | %(levelname)-8s | %(name)-30s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )
    console.setFormatter(formatter)
    root.addHandler(console)

    # Silence noisy third-party loggers
    for noisy in ["uvicorn.access", "sqlalchemy.engine", "httpcore", "httpx", "openai"]:
        logging.getLogger(noisy).setLevel(logging.WARNING)

    # Set specific module log levels
    logging.getLogger("hr_chatbot").setLevel(log_level)
    logging.getLogger("app").setLevel(log_level)

    logging.info(f"Logging configured: level={log_level}")
