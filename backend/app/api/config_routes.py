"""
Configuration API routes — roles, questions, scoring weights.
"""

import logging
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional

from app.database import get_db
from app.core.security import get_current_user, require_role
from app.models.user import User
from app.models.candidate import RoleQuestion
from app.schemas.schemas import QuestionConfig, ScoringWeights

logger = logging.getLogger("hr_chatbot.config")
router = APIRouter(prefix="/config", tags=["Configuration"])

# In-memory config for roles and scoring weights (could be DB-backed)
_roles_config = [
    {"id": "1", "role_name": "Software Developer", "description": "Software engineering and development roles"},
    {"id": "2", "role_name": "Marketing", "description": "Marketing and communications roles"},
    {"id": "3", "role_name": "Sales", "description": "Sales and business development roles"},
    {"id": "4", "role_name": "Data Analyst", "description": "Data analysis and business intelligence roles"},
    {"id": "5", "role_name": "HR", "description": "Human resources and talent management roles"},
]

_scoring_weights = ScoringWeights()


@router.get("/roles")
def get_roles(current_user: User = Depends(get_current_user)):
    """Get all configured roles."""
    return {"roles": _roles_config}


@router.post("/roles")
def create_role(
    role_name: str,
    description: Optional[str] = None,
    current_user: User = Depends(require_role("admin")),
):
    """Create a new role (admin only)."""
    new_id = str(len(_roles_config) + 1)
    role = {"id": new_id, "role_name": role_name, "description": description}
    _roles_config.append(role)
    return role


@router.get("/questions")
def get_questions(
    role: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get questions, optionally filtered by role."""
    query = db.query(RoleQuestion).filter(RoleQuestion.is_active == True)
    if role:
        query = query.filter(RoleQuestion.role == role)

    questions = query.order_by(RoleQuestion.order_index).all()
    return {
        "questions": [
            {
                "id": q.id,
                "role": q.role,
                "question_text": q.question_text,
                "question_type": q.question_type,
                "options": q.options,
                "order_index": q.order_index,
                "is_active": q.is_active,
            }
            for q in questions
        ]
    }


@router.post("/questions")
def create_question(
    request: QuestionConfig,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin", "hr_manager")),
):
    """Create a new role-specific question."""
    question = RoleQuestion(
        role=request.role,
        question_text=request.question_text,
        question_type=request.question_type,
        options=request.options,
        order_index=request.order_index,
        is_active=request.is_active,
    )
    db.add(question)
    db.commit()
    db.refresh(question)
    logger.info(f"Question created: role={request.role} by={current_user.email}")
    return {"id": question.id, "message": "Question created"}


@router.put("/questions/{question_id}")
def update_question(
    question_id: str,
    request: QuestionConfig,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin", "hr_manager")),
):
    """Update a question."""
    question = db.query(RoleQuestion).filter(RoleQuestion.id == question_id).first()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    question.question_text = request.question_text
    question.question_type = request.question_type
    question.options = request.options
    question.order_index = request.order_index
    question.is_active = request.is_active
    db.commit()
    return {"message": "Question updated"}


@router.delete("/questions/{question_id}")
def delete_question(
    question_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    """Delete a question (admin only)."""
    question = db.query(RoleQuestion).filter(RoleQuestion.id == question_id).first()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    db.delete(question)
    db.commit()
    return {"message": "Question deleted"}


@router.get("/scoring-weights")
def get_scoring_weights(current_user: User = Depends(get_current_user)):
    """Get current scoring weights."""
    return _scoring_weights.model_dump()


@router.put("/scoring-weights")
def update_scoring_weights(
    weights: ScoringWeights,
    current_user: User = Depends(require_role("admin")),
):
    """Update scoring weights (admin only)."""
    global _scoring_weights
    # Validate total = 100
    total = weights.experience + weights.skills + weights.stability + weights.communication + weights.role_fit
    if abs(total - 100) > 0.01:
        raise HTTPException(status_code=400, detail=f"Weights must sum to 100. Current: {total}")

    _scoring_weights = weights
    logger.info(f"Scoring weights updated by={current_user.email}: {weights.model_dump()}")
    return {"message": "Scoring weights updated", "weights": weights.model_dump()}
