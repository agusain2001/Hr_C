"""
Scoring and Ranking Engine.
Implements multi-factor scoring: Experience (25), Skills (20), Stability (15),
Communication (20), Role-Fit (20). Includes AI-powered assessment and red/green flag detection.
"""

import json
import logging
from typing import Dict, Any, Optional, List
from datetime import datetime

from sqlalchemy.orm import Session

from app.config import settings

logger = logging.getLogger(__name__)


class ScoringEngine:
    """Multi-factor candidate scoring and ranking engine."""

    # Default scoring weights
    WEIGHTS = {
        "experience": 25.0,
        "skills": 20.0,
        "stability": 15.0,
        "communication": 20.0,
        "role_fit": 20.0,
    }

    def __init__(self):
        self.llm = None
        if settings.OPENROUTER_API_KEY:
            try:
                from langchain_openai import ChatOpenAI
                self.llm = ChatOpenAI(
                    model=settings.OPENROUTER_MODEL,
                    temperature=0.2,
                    api_key=settings.OPENROUTER_API_KEY,
                    base_url=settings.OPENROUTER_BASE_URL,
                    default_headers={"HTTP-Referer": "https://hr-chatbot.local", "X-Title": "HR Chatbot"},
                )
            except Exception as e:
                logger.warning(f"Scoring LLM (OpenRouter) init failed: {e}")
        elif settings.GOOGLE_API_KEY:
            try:
                from langchain_google_genai import ChatGoogleGenerativeAI
                self.llm = ChatGoogleGenerativeAI(
                    model=settings.LLM_MODEL,
                    temperature=0.2,
                    google_api_key=settings.GOOGLE_API_KEY,
                )
            except Exception as e:
                logger.warning(f"Scoring LLM (Gemini) init failed: {e}")

    def calculate_score(self, candidate_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Calculate comprehensive score for a candidate.
        Returns detailed scoring breakdown.
        """
        scores = {}

        # Factor 1: Experience Score (25 points)
        scores["experience"] = self._score_experience(candidate_data)

        # Factor 2: Skills Score (20 points)
        scores["skills"] = self._score_skills(candidate_data)

        # Factor 3: Stability Score (15 points)
        scores["stability"] = self._score_stability(candidate_data)

        # Factor 4: Communication Score (20 points)
        scores["communication"] = self._score_communication(candidate_data)

        # Factor 5: Role Fit Score (20 points)
        scores["role_fit"] = self._score_role_fit(candidate_data)

        # Calculate weighted total
        total = sum(scores.values())

        # Apply modifiers (red/green flags)
        modifiers = self._calculate_modifiers(candidate_data)
        total = max(0, min(100, total + modifiers["total_modifier"]))

        return {
            "overall_score": round(total, 2),
            "factor_scores": {k: round(v, 2) for k, v in scores.items()},
            "modifiers": modifiers,
            "max_score": 100,
        }

    def _score_experience(self, data: Dict) -> float:
        """Score experience (max 25 points)."""
        total_exp = self._parse_float(data.get("total_experience", "0"))
        score = 0.0

        # Relevant experience: 0-15 points
        if total_exp >= 5:
            score += 15
        elif total_exp >= 3:
            score += 13
        elif total_exp >= 1:
            score += 10
        else:
            score += 5

        # Total experience bonus: 0-5 points (1 per 2 years, max 5)
        score += min(5, total_exp / 2)

        # Domain expertise match: 0-5 points (simplified)
        if data.get("responsibilities") and len(str(data.get("responsibilities", ""))) > 100:
            score += 3
        if data.get("previous_roles") and data["previous_roles"] not in ("none", "None", ""):
            score += 2

        return min(25, score)

    def _score_skills(self, data: Dict) -> float:
        """Score skills (max 20 points)."""
        score = 0.0

        # Role-specific question quality: 0-10 points
        role_responses = {k: v for k, v in data.get("responses", {}).items() if k.startswith("r_")}
        if role_responses:
            answered = sum(1 for v in role_responses.values() if v.get("answer") and not v.get("skipped"))
            total = len(role_responses)
            if total > 0:
                answer_quality = answered / total
                # Check response depth
                avg_len = sum(len(str(v.get("answer", ""))) for v in role_responses.values() if v.get("answer")) / max(answered, 1)
                depth_bonus = min(1.0, avg_len / 150)  # Good answers are >150 chars
                score += 10 * answer_quality * (0.5 + 0.5 * depth_bonus)

        # Typing test: 0-5 points
        typing_wpm = self._parse_float(data.get("typing_wpm", "0"))
        if typing_wpm >= 50:
            score += 5
        elif typing_wpm >= 40:
            score += 3
        elif typing_wpm >= 30:
            score += 2

        typing_accuracy = self._parse_float(data.get("typing_accuracy", "0"))
        if typing_accuracy < 85:
            score *= 0.5  # Penalize low accuracy

        # Technical skills mentioned: 0-5 points
        responsibilities = str(data.get("responsibilities", ""))
        if len(responsibilities) > 200:
            score += 3
        elif len(responsibilities) > 100:
            score += 2

        certifications = data.get("certifications", "")
        if certifications and certifications not in ("none", "None", ""):
            score += 2

        return min(20, score)

    def _score_stability(self, data: Dict) -> float:
        """Score career stability (max 15 points)."""
        score = 0.0
        total_exp = self._parse_float(data.get("total_experience", "0"))

        # Average tenure: 0-8 points
        prev_roles = str(data.get("previous_roles", ""))
        current_duration = str(data.get("current_duration", ""))

        # Estimate number of companies
        num_companies = 1
        if prev_roles and prev_roles.lower() not in ("none", ""):
            # Rough estimate: count company-related keywords
            num_companies += prev_roles.lower().count("company") + prev_roles.lower().count("worked at") + 1

        if total_exp > 0 and num_companies > 0:
            avg_tenure_months = (total_exp * 12) / num_companies
            if avg_tenure_months >= 36:  # 3+ years
                score += 8
            elif avg_tenure_months >= 24:
                score += 6
            elif avg_tenure_months >= 12:
                score += 4
            else:
                score += 2

        # Job switches: 0-4 points
        if num_companies <= 3:
            score += 4
        elif num_companies <= 5:
            score += 2
        else:
            score += 1

        # Career progression: 0-3 points
        reason = str(data.get("reason_for_change", "")).lower()
        if "growth" in reason or "career" in reason or "learn" in reason:
            score += 3
        elif "compensation" in reason or "salary" in reason:
            score += 2
        else:
            score += 1

        return min(15, score)

    def _score_communication(self, data: Dict) -> float:
        """Score communication (max 20 points)."""
        score = 0.0

        # Analyze all text responses for quality
        all_responses = data.get("responses", {})
        text_responses = [
            str(v.get("answer", "")) for v in all_responses.values()
            if v.get("answer") and not v.get("skipped") and len(str(v.get("answer", ""))) > 20
        ]

        if not text_responses:
            return 5  # Minimum score

        # Grammar and clarity: 0-10 points (simplified heuristic)
        total_length = sum(len(r) for r in text_responses)
        avg_length = total_length / len(text_responses)

        # Longer, more detailed responses indicate better communication
        if avg_length > 150:
            score += 8
        elif avg_length > 80:
            score += 6
        elif avg_length > 40:
            score += 4
        else:
            score += 2

        # Sentence structure (basic check)
        well_formed = sum(1 for r in text_responses if r[0].isupper() and r.endswith(('.', '!', '?')))
        structure_ratio = well_formed / len(text_responses) if text_responses else 0
        score += 2 * structure_ratio

        # Response quality (depth, relevance): 0-5 points
        detailed_responses = sum(1 for r in text_responses if len(r) > 100)
        quality_ratio = detailed_responses / max(len(text_responses), 1)
        score += 5 * quality_ratio

        # Professional language: 0-5 points
        professional_indicators = sum(
            1 for r in text_responses
            if any(word in r.lower() for word in [
                "experience", "responsible", "achieved", "managed", "developed",
                "implemented", "improved", "collaborated", "led", "designed"
            ])
        )
        prof_ratio = min(1.0, professional_indicators / max(len(text_responses), 1))
        score += 5 * prof_ratio

        return min(20, score)

    def _score_role_fit(self, data: Dict) -> float:
        """Score role fit (max 20 points)."""
        score = 0.0

        # Motivation and goals alignment: 0-8 points
        why_role = str(data.get("why_this_role", ""))
        career_goals = str(data.get("career_goals", ""))

        if len(why_role) > 150 and len(career_goals) > 150:
            score += 7
        elif len(why_role) > 80 and len(career_goals) > 80:
            score += 5
        elif len(why_role) > 30:
            score += 3
        else:
            score += 1

        # Check for role-specific keywords
        role = str(data.get("role", "")).lower()
        combined_text = (why_role + " " + career_goals).lower()
        if role in combined_text:
            score += 1

        # Cultural fit: 0-6 points
        why_company = str(data.get("why_this_company", ""))
        if len(why_company) > 100:
            score += 5
        elif len(why_company) > 50:
            score += 3
        else:
            score += 1

        # Application quality: 0-6 points
        reason_change = str(data.get("reason_for_change", ""))
        if len(reason_change) > 30:
            score += 4
        else:
            score += 2

        # Salary expectation reasonability
        last_ctc = self._parse_float(data.get("last_ctc", "0"))
        expected_ctc = self._parse_float(data.get("expected_ctc", "0"))
        if last_ctc > 0 and expected_ctc > 0:
            hike_pct = ((expected_ctc - last_ctc) / last_ctc) * 100
            if hike_pct <= 30:
                score += 2
            elif hike_pct <= 50:
                score += 1

        return min(20, score)

    def _calculate_modifiers(self, data: Dict) -> Dict:
        """Calculate score modifiers from red/green flags."""
        red_flags = []
        green_flags = []
        total_modifier = 0

        total_exp = self._parse_float(data.get("total_experience", "0"))

        # Red flag: Too many job switches
        prev_roles = str(data.get("previous_roles", ""))
        if prev_roles.lower().count("company") > 3 and total_exp < 5:
            red_flags.append({"flag": "Frequent job changes", "impact": -5})
            total_modifier -= 5

        # Red flag: Unrealistic salary expectation
        last_ctc = self._parse_float(data.get("last_ctc", "0"))
        expected_ctc = self._parse_float(data.get("expected_ctc", "0"))
        if last_ctc > 0 and expected_ctc > 0:
            hike = ((expected_ctc - last_ctc) / last_ctc) * 100
            if hike > 100:
                red_flags.append({"flag": "Unrealistic salary expectation (>100% hike)", "impact": -10})
                total_modifier -= 10

        # Red flag: Career gaps
        career_gaps = str(data.get("career_gaps", "")).lower()
        if career_gaps and career_gaps not in ("no", "none", "na", "n/a"):
            red_flags.append({"flag": "Career gap reported", "impact": -3})
            total_modifier -= 3

        # Green flag: Certifications
        certs = str(data.get("certifications", ""))
        if certs and certs.lower() not in ("none", "na", ""):
            green_flags.append({"flag": "Has relevant certifications", "impact": 3})
            total_modifier += 3

        # Green flag: Clear career goals
        goals = str(data.get("career_goals", ""))
        if len(goals) > 200:
            green_flags.append({"flag": "Clear, detailed career goals", "impact": 2})
            total_modifier += 2

        # Green flag: Strong communication
        why_role = str(data.get("why_this_role", ""))
        if len(why_role) > 200:
            green_flags.append({"flag": "Strong motivation and articulation", "impact": 3})
            total_modifier += 3

        return {
            "red_flags": red_flags,
            "green_flags": green_flags,
            "total_modifier": total_modifier,
        }

    def rank_candidates(self, db: Session, role: Optional[str] = None) -> List[Dict]:
        """Rank all candidates, optionally filtered by role."""
        from app.models.candidate import Candidate, Assessment

        query = db.query(Candidate).filter(Candidate.status != "in_progress")
        if role:
            query = query.filter(Candidate.role_applied == role)

        candidates = query.order_by(Candidate.overall_score.desc().nullslast()).all()

        ranked = []
        for idx, candidate in enumerate(candidates, 1):
            candidate.rank = idx
            ranked.append({
                "candidate_id": candidate.id,
                "rank": idx,
                "overall_score": candidate.overall_score,
                "role": candidate.role_applied,
                "status": candidate.status,
            })

            # Auto-shortlist top 10
            if idx <= 10 and candidate.status == "completed":
                candidate.status = "shortlisted"

        db.commit()
        return ranked

    @staticmethod
    def _parse_float(value: Any) -> float:
        """Safely parse a float value."""
        if isinstance(value, (int, float)):
            return float(value)
        try:
            cleaned = str(value).replace(",", "").strip()
            return float(cleaned)
        except (ValueError, TypeError):
            return 0.0


# Singleton
scoring_engine = ScoringEngine()
