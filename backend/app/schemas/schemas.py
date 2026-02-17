"""
Pydantic schemas for request/response validation.
"""

from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional, List, Any
from datetime import datetime


# ─────────────────────────── AUTH ───────────────────────────

class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: "UserResponse"


class RefreshRequest(BaseModel):
    refresh_token: str


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=100)
    password: str = Field(..., min_length=8)
    role: str = Field(default="viewer", pattern="^(admin|hr_manager|hr_executive|viewer)$")


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    is_active: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ─────────────────────────── INTERVIEW ───────────────────────────

class InterviewStartRequest(BaseModel):
    role: str = Field(..., min_length=1, max_length=100)
    candidate_email: Optional[str] = None


class InterviewStartResponse(BaseModel):
    session_id: str
    first_question: str
    total_questions: int
    current_phase: int


class InterviewRespondRequest(BaseModel):
    session_id: str
    answer: str


class InterviewRespondResponse(BaseModel):
    next_question: Optional[str] = None
    progress_percentage: float
    current_question_number: int
    total_questions: int
    can_go_back: bool
    phase: int
    is_complete: bool = False
    message: Optional[str] = None


class InterviewGoBackRequest(BaseModel):
    session_id: str


class InterviewGoBackResponse(BaseModel):
    previous_question: str
    current_answer: Optional[str] = None
    current_question_number: int


class InterviewStatusResponse(BaseModel):
    status: str
    current_question_number: int
    total_questions: int
    phase: int
    progress_percentage: float


class InterviewSubmitRequest(BaseModel):
    session_id: str


class InterviewSubmitResponse(BaseModel):
    candidate_id: str
    message: str
    profile_generation_started: bool


# ─────────────────────────── CANDIDATE ───────────────────────────

class PersonalInfoSchema(BaseModel):
    full_name: Optional[str] = None
    date_of_birth: Optional[str] = None
    age: Optional[int] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    linkedin_url: Optional[str] = None

    class Config:
        from_attributes = True


class EducationSchema(BaseModel):
    id: Optional[str] = None
    qualification_level: Optional[str] = None
    field_of_study: Optional[str] = None
    institution: Optional[str] = None
    graduation_year: Optional[int] = None
    grade_percentage: Optional[float] = None
    certifications: Optional[List[str]] = None

    class Config:
        from_attributes = True


class WorkExperienceSchema(BaseModel):
    id: Optional[str] = None
    job_title: Optional[str] = None
    company_name: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    duration_months: Optional[int] = None
    responsibilities: Optional[str] = None
    reason_for_leaving: Optional[str] = None
    employment_type: Optional[str] = None

    class Config:
        from_attributes = True


class CompensationSchema(BaseModel):
    last_ctc_annual: Optional[float] = None
    last_salary_monthly: Optional[float] = None
    expected_ctc: Optional[float] = None
    notice_period_days: Optional[int] = None
    salary_hike_percentage: Optional[float] = None

    class Config:
        from_attributes = True


class AssessmentSchema(BaseModel):
    typing_wpm: Optional[float] = None
    typing_accuracy: Optional[float] = None
    communication_score: Optional[float] = None
    role_fit_score: Optional[float] = None
    stability_score: Optional[float] = None
    experience_score: Optional[float] = None
    skills_score: Optional[float] = None
    ai_summary: Optional[str] = None

    class Config:
        from_attributes = True


class DocumentSchema(BaseModel):
    id: str
    document_type: str
    file_name: str
    file_path: str
    uploaded_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class InterviewResponseSchema(BaseModel):
    id: str
    question_id: str
    question_text: str
    answer_text: Optional[str] = None
    phase: Optional[int] = None
    answered_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class AIObservationSchema(BaseModel):
    id: str
    category: str
    observation_text: str
    confidence_score: Optional[float] = None
    generated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class CandidateListItem(BaseModel):
    id: str
    session_id: str
    role_applied: str
    status: str
    overall_score: Optional[float] = None
    rank: Optional[int] = None
    application_date: Optional[datetime] = None
    full_name: Optional[str] = None
    email: Optional[str] = None

    class Config:
        from_attributes = True


class CandidateProfile(BaseModel):
    id: str
    session_id: str
    role_applied: str
    status: str
    overall_score: Optional[float] = None
    rank: Optional[int] = None
    application_date: Optional[datetime] = None
    personal_info: Optional[PersonalInfoSchema] = None
    education: Optional[List[EducationSchema]] = None
    work_experience: Optional[List[WorkExperienceSchema]] = None
    compensation: Optional[CompensationSchema] = None
    assessment: Optional[AssessmentSchema] = None
    documents: Optional[List[DocumentSchema]] = None
    interview_responses: Optional[List[InterviewResponseSchema]] = None
    ai_observations: Optional[List[AIObservationSchema]] = None

    class Config:
        from_attributes = True


class CandidateListResponse(BaseModel):
    data: List[CandidateListItem]
    total: int
    page: int
    per_page: int


class ScoreOverrideRequest(BaseModel):
    new_score: float = Field(..., ge=0, le=100)
    override_reason: str = Field(..., min_length=10)


class StatusUpdateRequest(BaseModel):
    status: str = Field(..., pattern="^(in_progress|completed|shortlisted|rejected|hired)$")
    notes: Optional[str] = None


class ExportRequest(BaseModel):
    candidate_ids: List[str]
    format: str = Field(default="csv", pattern="^(csv|pdf)$")


# ─────────────────────────── SCORING ───────────────────────────

class ScoringDetail(BaseModel):
    candidate_id: str
    full_name: Optional[str] = None
    role_applied: str
    overall_score: Optional[float] = None
    rank: Optional[int] = None
    experience_score: Optional[float] = None
    skills_score: Optional[float] = None
    stability_score: Optional[float] = None
    communication_score: Optional[float] = None
    role_fit_score: Optional[float] = None

    class Config:
        from_attributes = True


class ManualOverrideRequest(BaseModel):
    candidate_id: str
    score_overrides: Optional[dict] = None
    rank_override: Optional[int] = None
    reason: str = Field(..., min_length=10)


# ─────────────────────────── SCHEDULING ───────────────────────────

class SlotCreate(BaseModel):
    start_time: datetime
    end_time: datetime
    interviewer_name: Optional[str] = None
    interviewer_email: Optional[str] = None
    role: Optional[str] = None


class SlotResponse(BaseModel):
    id: str
    start_time: datetime
    end_time: datetime
    interviewer_name: Optional[str] = None
    is_booked: bool
    role: Optional[str] = None

    class Config:
        from_attributes = True


class BookSlotRequest(BaseModel):
    candidate_id: str
    slot_id: str


class BookingResponse(BaseModel):
    id: str
    slot: SlotResponse
    candidate_id: str
    status: str
    calendar_event_id: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class RescheduleRequest(BaseModel):
    booking_id: str
    new_slot_id: str
    reason: Optional[str] = None


# ─────────────────────────── DASHBOARD ───────────────────────────

class DashboardStats(BaseModel):
    total_candidates: int
    by_status: dict
    by_role: dict
    avg_scores: dict
    completion_rate: float
    this_month: int
    this_week: int
    today: int


class ActivityEntry(BaseModel):
    id: str
    action: str
    entity_type: str
    entity_id: str
    user_name: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ─────────────────────────── CONFIG ───────────────────────────

class RoleConfig(BaseModel):
    id: Optional[str] = None
    role_name: str
    description: Optional[str] = None


class QuestionConfig(BaseModel):
    id: Optional[str] = None
    role: str
    question_text: str
    question_type: str = "text"
    options: Optional[List[str]] = None
    order_index: int = 0
    is_active: bool = True


class ScoringWeights(BaseModel):
    experience: float = 25.0
    skills: float = 20.0
    stability: float = 15.0
    communication: float = 20.0
    role_fit: float = 20.0


class TypingTestResult(BaseModel):
    wpm: float
    accuracy: float
    total_characters: int
    correct_characters: int
    duration_seconds: int = 60


# Forward reference resolution
TokenResponse.model_rebuild()
