"""
Scoring & Ranking API routes.
"""

import logging
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import desc
from typing import Optional

from app.database import get_db
from app.core.security import get_current_user, require_role
from app.models.user import User, AuditLog
from app.models.candidate import Candidate, Assessment
from app.services.scoring import scoring_engine
from app.schemas.schemas import ScoringDetail, ManualOverrideRequest

logger = logging.getLogger("hr_chatbot.scoring")
router = APIRouter(prefix="/scoring", tags=["Scoring & Ranking"])


@router.get("/candidates")
def get_scored_candidates(
    role: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all candidates with detailed score breakdowns."""
    query = db.query(Candidate).options(
        joinedload(Candidate.personal_info),
        joinedload(Candidate.assessment),
    ).filter(Candidate.status != "in_progress")

    if role:
        query = query.filter(Candidate.role_applied == role)

    candidates = query.order_by(desc(Candidate.overall_score).nullslast()).all()

    result = []
    for c in candidates:
        result.append({
            "candidate_id": c.id,
            "full_name": c.personal_info.full_name if c.personal_info else None,
            "role_applied": c.role_applied,
            "overall_score": c.overall_score,
            "rank": c.rank,
            "status": c.status,
            "experience_score": c.assessment.experience_score if c.assessment else None,
            "skills_score": c.assessment.skills_score if c.assessment else None,
            "stability_score": c.assessment.stability_score if c.assessment else None,
            "communication_score": c.assessment.communication_score if c.assessment else None,
            "role_fit_score": c.assessment.role_fit_score if c.assessment else None,
        })

    logger.info(f"Scored candidates listed: {len(result)} results role={role} by={current_user.email}")
    return {"candidates": result, "total": len(result)}


@router.post("/recalculate/{candidate_id}")
def recalculate_score(
    candidate_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin", "hr_manager")),
):
    """Recalculate score for a specific candidate."""
    candidate = db.query(Candidate).options(
        joinedload(Candidate.assessment),
        joinedload(Candidate.interview_responses),
    ).filter(Candidate.id == candidate_id).first()

    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    # Rebuild collected data from interview responses
    collected_data = {}
    responses_dict = {}
    for resp in candidate.interview_responses:
        responses_dict[resp.question_id] = {
            "question": resp.question_text,
            "answer": resp.answer_text,
        }

    # Re-score
    score_result = scoring_engine.calculate_score({
        **collected_data,
        "responses": responses_dict,
        "role": candidate.role_applied,
    })

    # Update assessment
    if candidate.assessment:
        candidate.assessment.experience_score = score_result["factor_scores"]["experience"]
        candidate.assessment.skills_score = score_result["factor_scores"]["skills"]
        candidate.assessment.stability_score = score_result["factor_scores"]["stability"]
        candidate.assessment.communication_score = score_result["factor_scores"]["communication"]
        candidate.assessment.role_fit_score = score_result["factor_scores"]["role_fit"]

    old_score = candidate.overall_score
    candidate.overall_score = score_result["overall_score"]
    db.commit()

    logger.info(f"Score recalculated: candidate={candidate_id} old={old_score} new={score_result['overall_score']} by={current_user.email}")

    return {
        "candidate_id": candidate_id,
        "old_score": old_score,
        "new_score": score_result["overall_score"],
        "factor_scores": score_result["factor_scores"],
    }


@router.get("/top-candidates")
def get_top_candidates(
    role: Optional[str] = None,
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get top N candidates by score."""
    query = db.query(Candidate).options(
        joinedload(Candidate.personal_info),
        joinedload(Candidate.assessment),
    ).filter(
        Candidate.status != "in_progress",
        Candidate.overall_score.isnot(None),
    )

    if role:
        query = query.filter(Candidate.role_applied == role)

    candidates = query.order_by(desc(Candidate.overall_score)).limit(limit).all()

    result = []
    for idx, c in enumerate(candidates, 1):
        result.append({
            "rank": idx,
            "candidate_id": c.id,
            "full_name": c.personal_info.full_name if c.personal_info else None,
            "email": c.personal_info.email if c.personal_info else None,
            "role_applied": c.role_applied,
            "overall_score": c.overall_score,
            "status": c.status,
        })

    return {"top_candidates": result}


@router.put("/manual-override")
def manual_override(
    request: ManualOverrideRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin", "hr_manager")),
):
    """Manually override scores and ranking."""
    candidate = db.query(Candidate).options(
        joinedload(Candidate.assessment),
    ).filter(Candidate.id == request.candidate_id).first()

    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    old_score = candidate.overall_score
    old_rank = candidate.rank

    # Apply score overrides
    if request.score_overrides and candidate.assessment:
        for factor, value in request.score_overrides.items():
            if hasattr(candidate.assessment, f"{factor}_score"):
                setattr(candidate.assessment, f"{factor}_score", value)

        # Recalculate overall from component scores
        assessment = candidate.assessment
        total = sum(filter(None, [
            assessment.experience_score,
            assessment.skills_score,
            assessment.stability_score,
            assessment.communication_score,
            assessment.role_fit_score,
        ]))
        candidate.overall_score = min(100, total)

    if request.rank_override:
        candidate.rank = request.rank_override

    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="manual_override",
        entity_type="candidate",
        entity_id=request.candidate_id,
        old_value=f"score={old_score}, rank={old_rank}",
        new_value=f"score={candidate.overall_score}, rank={candidate.rank}",
        reason=request.reason,
    )
    db.add(audit)
    db.commit()

    logger.info(f"Manual override: candidate={request.candidate_id} score={old_score}→{candidate.overall_score} rank={old_rank}→{candidate.rank} by={current_user.email}")
    return {
        "message": "Override applied",
        "candidate_id": request.candidate_id,
        "new_score": candidate.overall_score,
        "new_rank": candidate.rank,
    }


@router.post("/rank-all")
def rank_all_candidates(
    role: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin", "hr_manager")),
):
    """Recalculate rankings for all candidates."""
    result = scoring_engine.rank_candidates(db, role)
    logger.info(f"Batch rankings: {len(result)} candidates ranked role={role} by={current_user.email}")
    return {"message": "Rankings updated", "ranked_count": len(result), "rankings": result}
