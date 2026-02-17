"""
Core candidate model and all related data models:
- Candidate (main record)
- PersonalInfo
- Education
- WorkExperience
- Compensation
- Assessment
- Document
- InterviewResponse
- AIObservation
"""

import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, DateTime,
    Text, ForeignKey, Enum, JSON
)
from sqlalchemy.orm import relationship
from app.database import Base
import enum


class CandidateStatus(str, enum.Enum):
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    SHORTLISTED = "shortlisted"
    REJECTED = "rejected"
    HIRED = "hired"


class DocumentType(str, enum.Enum):
    RESUME = "resume"
    CERTIFICATE = "certificate"
    PORTFOLIO = "portfolio"


class EmploymentType(str, enum.Enum):
    FULL_TIME = "full_time"
    CONTRACT = "contract"
    FREELANCE = "freelance"
    INTERNSHIP = "internship"


class ObservationCategory(str, enum.Enum):
    RED_FLAG = "red_flag"
    GREEN_FLAG = "green_flag"
    NEUTRAL = "neutral_observation"


# ─────────────────────────── CANDIDATE ───────────────────────────

class Candidate(Base):
    __tablename__ = "candidates"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = Column(String(36), unique=True, nullable=False, index=True)
    application_date = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    role_applied = Column(String(100), nullable=False, index=True)
    status = Column(String(20), default=CandidateStatus.IN_PROGRESS, index=True)
    overall_score = Column(Float, nullable=True)
    rank = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    personal_info = relationship("PersonalInfo", back_populates="candidate", uselist=False, cascade="all, delete-orphan")
    education = relationship("Education", back_populates="candidate", cascade="all, delete-orphan")
    work_experience = relationship("WorkExperience", back_populates="candidate", cascade="all, delete-orphan")
    compensation = relationship("Compensation", back_populates="candidate", uselist=False, cascade="all, delete-orphan")
    assessment = relationship("Assessment", back_populates="candidate", uselist=False, cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="candidate", cascade="all, delete-orphan")
    interview_responses = relationship("InterviewResponse", back_populates="candidate", cascade="all, delete-orphan")
    ai_observations = relationship("AIObservation", back_populates="candidate", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Candidate {self.id} — {self.role_applied} ({self.status})>"


# ─────────────────────────── PERSONAL INFO ───────────────────────────

class PersonalInfo(Base):
    __tablename__ = "personal_info"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), unique=True, nullable=False)
    full_name = Column(String(100), nullable=True)
    date_of_birth = Column(String(20), nullable=True)
    age = Column(Integer, nullable=True)
    email = Column(String(255), nullable=True, index=True)
    phone = Column(String(20), nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    linkedin_url = Column(String(500), nullable=True)

    candidate = relationship("Candidate", back_populates="personal_info")


# ─────────────────────────── EDUCATION ───────────────────────────

class Education(Base):
    __tablename__ = "education"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False)
    qualification_level = Column(String(50), nullable=True)  # SSC, HSC, Diploma, Bachelor's, Master's, PhD
    field_of_study = Column(String(200), nullable=True)
    institution = Column(String(300), nullable=True)
    graduation_year = Column(Integer, nullable=True)
    grade_percentage = Column(Float, nullable=True)
    certifications = Column(JSON, nullable=True, default=list)

    candidate = relationship("Candidate", back_populates="education")


# ─────────────────────────── WORK EXPERIENCE ───────────────────────────

class WorkExperience(Base):
    __tablename__ = "work_experience"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False)
    job_title = Column(String(200), nullable=True)
    company_name = Column(String(300), nullable=True)
    start_date = Column(String(20), nullable=True)
    end_date = Column(String(20), nullable=True)  # "present" for current role
    duration_months = Column(Integer, nullable=True)
    responsibilities = Column(Text, nullable=True)
    reason_for_leaving = Column(Text, nullable=True)
    employment_type = Column(String(20), nullable=True)

    candidate = relationship("Candidate", back_populates="work_experience")


# ─────────────────────────── COMPENSATION ───────────────────────────

class Compensation(Base):
    __tablename__ = "compensation"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), unique=True, nullable=False)
    last_ctc_annual = Column(Float, nullable=True)
    last_salary_monthly = Column(Float, nullable=True)
    expected_ctc = Column(Float, nullable=True)
    notice_period_days = Column(Integer, nullable=True)
    salary_hike_percentage = Column(Float, nullable=True)

    candidate = relationship("Candidate", back_populates="compensation")


# ─────────────────────────── ASSESSMENT ───────────────────────────

class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), unique=True, nullable=False)
    typing_wpm = Column(Float, nullable=True)
    typing_accuracy = Column(Float, nullable=True)
    communication_score = Column(Float, nullable=True)
    role_fit_score = Column(Float, nullable=True)
    stability_score = Column(Float, nullable=True)
    experience_score = Column(Float, nullable=True)
    skills_score = Column(Float, nullable=True)
    ai_summary = Column(Text, nullable=True)

    candidate = relationship("Candidate", back_populates="assessment")


# ─────────────────────────── DOCUMENT ───────────────────────────

class Document(Base):
    __tablename__ = "documents"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False)
    document_type = Column(String(20), nullable=False)
    file_name = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_size = Column(Integer, nullable=True)
    uploaded_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    candidate = relationship("Candidate", back_populates="documents")


# ─────────────────────────── INTERVIEW RESPONSE ───────────────────────────

class InterviewResponse(Base):
    __tablename__ = "interview_responses"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False)
    question_id = Column(String(50), nullable=False)
    question_text = Column(Text, nullable=False)
    answer_text = Column(Text, nullable=True)
    phase = Column(Integer, nullable=True)
    answered_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    candidate = relationship("Candidate", back_populates="interview_responses")


# ─────────────────────────── AI OBSERVATION ───────────────────────────

class AIObservation(Base):
    __tablename__ = "ai_observations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False)
    category = Column(String(30), nullable=False)  # red_flag, green_flag, neutral_observation
    observation_text = Column(Text, nullable=False)
    confidence_score = Column(Float, nullable=True)
    generated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    candidate = relationship("Candidate", back_populates="ai_observations")


# ─────────────────────────── ROLE QUESTIONS ───────────────────────────

class RoleQuestion(Base):
    __tablename__ = "role_questions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    role = Column(String(100), nullable=False, index=True)
    question_text = Column(Text, nullable=False)
    question_type = Column(String(30), default="text")  # text, multiple_choice, scenario
    options = Column(JSON, nullable=True)  # For multiple choice
    order_index = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


# ─────────────────────────── SCHEDULING ───────────────────────────

class InterviewSlot(Base):
    __tablename__ = "interview_slots"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    start_time = Column(DateTime, nullable=False)
    end_time = Column(DateTime, nullable=False)
    interviewer_name = Column(String(100), nullable=True)
    interviewer_email = Column(String(255), nullable=True)
    is_booked = Column(Boolean, default=False)
    role = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    booking = relationship("InterviewBooking", back_populates="slot", uselist=False)


class InterviewBooking(Base):
    __tablename__ = "interview_bookings"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    slot_id = Column(String(36), ForeignKey("interview_slots.id"), unique=True, nullable=False)
    candidate_id = Column(String(36), ForeignKey("candidates.id"), nullable=False)
    calendar_event_id = Column(String(255), nullable=True)
    status = Column(String(20), default="confirmed")  # confirmed, rescheduled, cancelled
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    slot = relationship("InterviewSlot", back_populates="booking")
    candidate = relationship("Candidate")
