"""
Candidate management API routes.
Full CRUD with pagination, filtering, sorting, export, and audit logging.
"""

import csv
import io
import logging
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import desc, asc
from typing import Optional

from app.database import get_db
from app.core.security import get_current_user, require_role
from app.models.user import User, AuditLog
from app.models.candidate import Candidate, PersonalInfo, Assessment
from app.schemas.schemas import (
    CandidateListResponse, CandidateListItem, CandidateProfile,
    PersonalInfoSchema, EducationSchema, WorkExperienceSchema,
    CompensationSchema, AssessmentSchema, DocumentSchema,
    InterviewResponseSchema, AIObservationSchema,
    ScoreOverrideRequest, StatusUpdateRequest, ExportRequest,
)

logger = logging.getLogger("hr_chatbot.candidates")
router = APIRouter(prefix="/candidates", tags=["Candidates"])


@router.get("", response_model=CandidateListResponse)
def list_candidates(
    page: int = Query(1, ge=1),
    per_page: int = Query(50, ge=1, le=100),
    role: Optional[str] = None,
    status: Optional[str] = None,
    min_score: Optional[float] = Query(None, ge=0, le=100),
    max_score: Optional[float] = Query(None, ge=0, le=100),
    search: Optional[str] = None,
    sort_by: str = Query("application_date", pattern="^(application_date|overall_score|rank|full_name)$"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List candidates with pagination, filtering, and sorting."""
    query = db.query(Candidate).outerjoin(PersonalInfo)

    # Apply filters
    if role:
        query = query.filter(Candidate.role_applied == role)
    if status:
        statuses = status.split(",")
        query = query.filter(Candidate.status.in_(statuses))
    if min_score is not None:
        query = query.filter(Candidate.overall_score >= min_score)
    if max_score is not None:
        query = query.filter(Candidate.overall_score <= max_score)
    if search:
        search_pattern = f"%{search}%"
        query = query.filter(
            (PersonalInfo.full_name.ilike(search_pattern)) |
            (PersonalInfo.email.ilike(search_pattern))
        )

    total = query.count()

    # Sort
    sort_col = {
        "application_date": Candidate.application_date,
        "overall_score": Candidate.overall_score,
        "rank": Candidate.rank,
        "full_name": PersonalInfo.full_name,
    }.get(sort_by, Candidate.application_date)

    if sort_order == "desc":
        query = query.order_by(desc(sort_col).nullslast())
    else:
        query = query.order_by(asc(sort_col).nullsfirst())

    candidates = query.offset((page - 1) * per_page).limit(per_page).all()

    logger.info(f"Candidates listed: page={page} total={total} filters={{role={role}, status={status}, search={search}}} by={current_user.email}")

    items = []
    for c in candidates:
        items.append(CandidateListItem(
            id=c.id,
            session_id=c.session_id,
            role_applied=c.role_applied,
            status=c.status,
            overall_score=c.overall_score,
            rank=c.rank,
            application_date=c.application_date,
            full_name=c.personal_info.full_name if c.personal_info else None,
            email=c.personal_info.email if c.personal_info else None,
        ))

    return CandidateListResponse(data=items, total=total, page=page, per_page=per_page)


@router.get("/{candidate_id}", response_model=CandidateProfile)
def get_candidate(
    candidate_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get complete candidate profile with all related data."""
    candidate = db.query(Candidate).options(
        joinedload(Candidate.personal_info),
        joinedload(Candidate.education),
        joinedload(Candidate.work_experience),
        joinedload(Candidate.compensation),
        joinedload(Candidate.assessment),
        joinedload(Candidate.documents),
        joinedload(Candidate.interview_responses),
        joinedload(Candidate.ai_observations),
    ).filter(Candidate.id == candidate_id).first()

    if not candidate:
        logger.warning(f"Candidate not found: {candidate_id}")
        raise HTTPException(status_code=404, detail="Candidate not found")

    logger.info(f"Candidate profile viewed: {candidate_id} by={current_user.email}")

    return CandidateProfile(
        id=candidate.id,
        session_id=candidate.session_id,
        role_applied=candidate.role_applied,
        status=candidate.status,
        overall_score=candidate.overall_score,
        rank=candidate.rank,
        application_date=candidate.application_date,
        personal_info=PersonalInfoSchema.model_validate(candidate.personal_info) if candidate.personal_info else None,
        education=[EducationSchema.model_validate(e) for e in candidate.education] if candidate.education else [],
        work_experience=[WorkExperienceSchema.model_validate(w) for w in candidate.work_experience] if candidate.work_experience else [],
        compensation=CompensationSchema.model_validate(candidate.compensation) if candidate.compensation else None,
        assessment=AssessmentSchema.model_validate(candidate.assessment) if candidate.assessment else None,
        documents=[DocumentSchema.model_validate(d) for d in candidate.documents] if candidate.documents else [],
        interview_responses=[InterviewResponseSchema.model_validate(r) for r in candidate.interview_responses] if candidate.interview_responses else [],
        ai_observations=[AIObservationSchema.model_validate(o) for o in candidate.ai_observations] if candidate.ai_observations else [],
    )


@router.put("/{candidate_id}/score")
def override_score(
    candidate_id: str,
    request: ScoreOverrideRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin", "hr_manager")),
):
    """Override candidate score with audit trail (admin/HR manager only)."""
    candidate = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    old_score = candidate.overall_score
    candidate.overall_score = request.new_score

    audit = AuditLog(
        user_id=current_user.id,
        action="score_override",
        entity_type="candidate",
        entity_id=candidate_id,
        old_value=str(old_score),
        new_value=str(request.new_score),
        reason=request.override_reason,
    )
    db.add(audit)
    db.commit()

    logger.info(f"Score override: candidate={candidate_id} old={old_score} new={request.new_score} by={current_user.email} reason='{request.override_reason}'")
    return {"message": "Score updated", "old_score": old_score, "new_score": request.new_score}


@router.put("/{candidate_id}/status")
def update_status(
    candidate_id: str,
    request: StatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin", "hr_manager", "hr_executive")),
):
    """Update candidate status with audit trail."""
    candidate = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    old_status = candidate.status
    candidate.status = request.status

    audit = AuditLog(
        user_id=current_user.id,
        action="status_change",
        entity_type="candidate",
        entity_id=candidate_id,
        old_value=old_status,
        new_value=request.status,
        reason=request.notes,
    )
    db.add(audit)
    db.commit()

    logger.info(f"Status changed: candidate={candidate_id} {old_status} → {request.status} by={current_user.email}")
    return {"message": "Status updated", "old_status": old_status, "new_status": request.status}


@router.delete("/{candidate_id}")
def delete_candidate(
    candidate_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    """Delete a candidate permanently (admin only)."""
    candidate = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    logger.warning(f"Candidate DELETED: {candidate_id} by={current_user.email}")
    db.delete(candidate)
    db.commit()
    return {"message": "Candidate deleted"}


@router.post("/export")
def export_candidates(
    request: ExportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Export selected candidates as CSV download."""
    candidates = db.query(Candidate).options(
        joinedload(Candidate.personal_info),
        joinedload(Candidate.assessment),
    ).filter(Candidate.id.in_(request.candidate_ids)).all()

    if request.format == "csv":
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Name", "Email", "Role", "Status", "Score", "Rank",
            "Experience Score", "Skills Score", "Stability Score",
            "Communication Score", "Role Fit Score", "Applied Date",
        ])

        for c in candidates:
            writer.writerow([
                c.personal_info.full_name if c.personal_info else "N/A",
                c.personal_info.email if c.personal_info else "N/A",
                c.role_applied, c.status,
                c.overall_score or "N/A", c.rank or "N/A",
                c.assessment.experience_score if c.assessment else "N/A",
                c.assessment.skills_score if c.assessment else "N/A",
                c.assessment.stability_score if c.assessment else "N/A",
                c.assessment.communication_score if c.assessment else "N/A",
                c.assessment.role_fit_score if c.assessment else "N/A",
                c.application_date.isoformat() if c.application_date else "N/A",
            ])

        output.seek(0)
        logger.info(f"CSV export: {len(candidates)} candidates by={current_user.email}")
        return StreamingResponse(
            iter([output.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=candidates_export.csv"},
        )

    raise HTTPException(status_code=400, detail="Only CSV export is currently supported.")
