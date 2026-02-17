"""
Import all models so SQLAlchemy registers them with Base.metadata.
"""

from app.models.user import User, AuditLog  # noqa
from app.models.candidate import (  # noqa
    Candidate,
    PersonalInfo,
    Education,
    WorkExperience,
    Compensation,
    Assessment,
    Document,
    InterviewResponse,
    AIObservation,
    RoleQuestion,
    InterviewSlot,
    InterviewBooking,
)
