"""
Profile generation service.
Generates comprehensive candidate profiles from interview data.
"""

import json
import logging
from typing import Dict, Any, Optional
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.candidate import (
    Candidate, PersonalInfo, Education, WorkExperience,
    Compensation, Assessment, InterviewResponse, AIObservation,
)
from app.services.scoring import scoring_engine
from app.config import settings

logger = logging.getLogger(__name__)


class ProfileGenerator:
    """Generates candidate profiles from interview session data."""

    def __init__(self):
        self.llm = None
        if settings.OPENROUTER_API_KEY:
            try:
                from langchain_openai import ChatOpenAI
                self.llm = ChatOpenAI(
                    model=settings.OPENROUTER_MODEL,
                    temperature=0.3,
                    api_key=settings.OPENROUTER_API_KEY,
                    base_url=settings.OPENROUTER_BASE_URL,
                    default_headers={"HTTP-Referer": "https://hr-chatbot.local", "X-Title": "HR Chatbot"},
                )
            except Exception:
                pass
        elif settings.GOOGLE_API_KEY:
            try:
                from langchain_google_genai import ChatGoogleGenerativeAI
                self.llm = ChatGoogleGenerativeAI(
                    model=settings.LLM_MODEL,
                    temperature=0.3,
                    google_api_key=settings.GOOGLE_API_KEY,
                )
            except Exception:
                pass

    def generate_profile(self, db: Session, session_data: Dict[str, Any]) -> str:
        """
        Generate a complete candidate profile from interview session data.
        Saves all data to database tables and calculates scores.
        Returns the candidate_id.
        """
        collected = session_data.get("collected_data", {})
        responses = session_data.get("responses", {})
        role = session_data.get("role", "General")
        session_id = session_data.get("session_id")

        # 1. Create candidate record
        candidate = Candidate(
            session_id=session_id,
            role_applied=role,
            status="completed",
        )
        db.add(candidate)
        db.flush()

        # 2. Personal Info
        self._save_personal_info(db, candidate.id, collected)

        # 3. Education
        self._save_education(db, candidate.id, collected)

        # 4. Work Experience
        self._save_work_experience(db, candidate.id, collected)

        # 5. Compensation
        self._save_compensation(db, candidate.id, collected)

        # 6. Save all interview responses
        self._save_responses(db, candidate.id, responses)

        # 7. Calculate scores
        score_data = scoring_engine.calculate_score({**collected, "responses": responses, "role": role})

        # 8. Save assessment
        assessment = Assessment(
            candidate_id=candidate.id,
            typing_wpm=self._safe_float(collected.get("typing_wpm")),
            typing_accuracy=self._safe_float(collected.get("typing_accuracy")),
            communication_score=score_data["factor_scores"].get("communication"),
            role_fit_score=score_data["factor_scores"].get("role_fit"),
            stability_score=score_data["factor_scores"].get("stability"),
            experience_score=score_data["factor_scores"].get("experience"),
            skills_score=score_data["factor_scores"].get("skills"),
            ai_summary=self._generate_summary(collected, role),
        )
        db.add(assessment)

        # 9. Save AI observations (flags)
        self._save_observations(db, candidate.id, score_data.get("modifiers", {}))

        # 10. Update candidate overall score
        candidate.overall_score = score_data["overall_score"]

        db.commit()
        logger.info(f"Profile generated for candidate {candidate.id}, score: {candidate.overall_score}")

        return candidate.id

    def _save_personal_info(self, db: Session, candidate_id: str, data: Dict):
        """Save personal information."""
        # Parse age from DOB if possible
        age = None
        dob = data.get("date_of_birth", "")
        if dob and "Age:" in dob:
            try:
                age = int(dob.split("Age: ")[1])
            except (ValueError, IndexError):
                pass

        # Parse location
        location = data.get("location", "")
        city, state = "", ""
        if "," in location:
            parts = location.split(",", 1)
            city = parts[0].strip()
            state = parts[1].strip()
        else:
            city = location

        info = PersonalInfo(
            candidate_id=candidate_id,
            full_name=data.get("full_name"),
            date_of_birth=dob,
            age=age,
            email=data.get("email"),
            phone=data.get("phone"),
            city=city,
            state=state,
            linkedin_url=data.get("linkedin_url"),
        )
        db.add(info)

    def _save_education(self, db: Session, candidate_id: str, data: Dict):
        """Save education records."""
        certs = data.get("certifications", "")
        cert_list = []
        if certs and certs.lower() not in ("none", "na", ""):
            cert_list = [c.strip() for c in certs.split(",")]

        edu = Education(
            candidate_id=candidate_id,
            qualification_level=data.get("qualification"),
            field_of_study=data.get("field_of_study"),
            institution=data.get("institution"),
            graduation_year=self._safe_int(data.get("graduation_year")),
            grade_percentage=self._safe_float(data.get("grade")),
            certifications=cert_list,
        )
        db.add(edu)

    def _save_work_experience(self, db: Session, candidate_id: str, data: Dict):
        """Save work experience records."""
        # Current/most recent role
        exp = WorkExperience(
            candidate_id=candidate_id,
            job_title=data.get("current_role"),
            company_name=data.get("current_company"),
            start_date=None,
            end_date="present",
            duration_months=None,
            responsibilities=data.get("responsibilities"),
            reason_for_leaving=data.get("reason_leaving"),
            employment_type="full_time",
        )
        db.add(exp)

    def _save_compensation(self, db: Session, candidate_id: str, data: Dict):
        """Save compensation data."""
        last_ctc = self._safe_float(data.get("last_ctc"))
        expected_ctc = self._safe_float(data.get("expected_ctc"))

        hike_pct = None
        if last_ctc and expected_ctc and last_ctc > 0:
            hike_pct = round(((expected_ctc - last_ctc) / last_ctc) * 100, 2)

        comp = Compensation(
            candidate_id=candidate_id,
            last_ctc_annual=last_ctc,
            last_salary_monthly=self._safe_float(data.get("in_hand_salary")),
            expected_ctc=expected_ctc,
            notice_period_days=self._safe_int(data.get("notice_period")),
            salary_hike_percentage=hike_pct,
        )
        db.add(comp)

    def _save_responses(self, db: Session, candidate_id: str, responses: Dict):
        """Save all interview responses."""
        for qid, resp in responses.items():
            ir = InterviewResponse(
                candidate_id=candidate_id,
                question_id=qid,
                question_text=resp.get("question", ""),
                answer_text=str(resp.get("answer", "")),
                phase=resp.get("phase"),
            )
            db.add(ir)

    def _save_observations(self, db: Session, candidate_id: str, modifiers: Dict):
        """Save AI observations (red/green flags)."""
        for flag in modifiers.get("red_flags", []):
            obs = AIObservation(
                candidate_id=candidate_id,
                category="red_flag",
                observation_text=flag["flag"],
                confidence_score=0.8,
            )
            db.add(obs)

        for flag in modifiers.get("green_flags", []):
            obs = AIObservation(
                candidate_id=candidate_id,
                category="green_flag",
                observation_text=flag["flag"],
                confidence_score=0.8,
            )
            db.add(obs)

    def _generate_summary(self, data: Dict, role: str) -> str:
        """Generate a professional summary."""
        name = data.get("full_name", "Candidate")
        exp = data.get("total_experience", "N/A")
        current_role = data.get("current_role", "N/A")
        company = data.get("current_company", "N/A")
        qual = data.get("qualification", "N/A")
        field = data.get("field_of_study", "N/A")

        summary = (
            f"{name} is a professional with {exp} years of experience, "
            f"currently working as {current_role} at {company}. "
            f"They hold a {qual} degree in {field}. "
            f"They are applying for the {role} position."
        )

        goals = data.get("career_goals", "")
        if goals and len(goals) > 50:
            summary += f" Their career goals include: {goals[:200]}."

        return summary

    @staticmethod
    def _safe_float(value) -> Optional[float]:
        if value is None:
            return None
        try:
            return float(str(value).replace(",", "").strip())
        except (ValueError, TypeError):
            return None

    @staticmethod
    def _safe_int(value) -> Optional[int]:
        if value is None:
            return None
        try:
            return int(float(str(value).replace(",", "").strip()))
        except (ValueError, TypeError):
            return None


# Singleton
profile_generator = ProfileGenerator()
