"""
Admin Dashboard API routes — stats, analytics, and activity feed.
"""

import logging
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional

from app.database import get_db
from app.core.security import get_current_user
from app.models.user import User, AuditLog
from app.models.candidate import Candidate

logger = logging.getLogger("hr_chatbot.dashboard")
router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats")
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get overview dashboard statistics."""
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today_start - timedelta(days=now.weekday())
    month_start = today_start.replace(day=1)

    total = db.query(Candidate).count()

    # By status
    status_counts = dict(
        db.query(Candidate.status, func.count(Candidate.id))
        .group_by(Candidate.status)
        .all()
    )

    # By role
    role_counts = dict(
        db.query(Candidate.role_applied, func.count(Candidate.id))
        .group_by(Candidate.role_applied)
        .all()
    )

    # Average scores by role
    avg_scores_raw = (
        db.query(Candidate.role_applied, func.avg(Candidate.overall_score))
        .filter(Candidate.overall_score.isnot(None))
        .group_by(Candidate.role_applied)
        .all()
    )
    avg_scores = {role: round(float(avg), 2) for role, avg in avg_scores_raw if avg}

    # Time-based counts
    this_month = db.query(Candidate).filter(Candidate.created_at >= month_start).count()
    this_week = db.query(Candidate).filter(Candidate.created_at >= week_start).count()
    today = db.query(Candidate).filter(Candidate.created_at >= today_start).count()

    # Completion rate
    completed = status_counts.get("completed", 0) + status_counts.get("shortlisted", 0) + status_counts.get("hired", 0)
    in_progress = status_counts.get("in_progress", 0)
    completion_rate = round((completed / max(total, 1)) * 100, 1)

    return {
        "total_candidates": total,
        "by_status": status_counts,
        "by_role": role_counts,
        "avg_scores": avg_scores,
        "completion_rate": completion_rate,
        "this_month": this_month,
        "this_week": this_week,
        "today": today,
    }


@router.get("/recent-activity")
def get_recent_activity(
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get recent admin activity feed."""
    activities = (
        db.query(AuditLog)
        .order_by(AuditLog.created_at.desc())
        .limit(limit)
        .all()
    )

    result = []
    for a in activities:
        user = db.query(User).filter(User.id == a.user_id).first()
        result.append({
            "id": a.id,
            "action": a.action,
            "entity_type": a.entity_type,
            "entity_id": a.entity_id,
            "old_value": a.old_value,
            "new_value": a.new_value,
            "reason": a.reason,
            "user_name": user.full_name if user else "System",
            "created_at": a.created_at.isoformat() if a.created_at else None,
        })

    return {"activities": result}


@router.get("/analytics/funnel")
def get_funnel_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get funnel analysis: applied → completed → shortlisted → hired."""
    total = db.query(Candidate).count()
    completed = db.query(Candidate).filter(Candidate.status.in_(["completed", "shortlisted", "rejected", "hired"])).count()
    shortlisted = db.query(Candidate).filter(Candidate.status.in_(["shortlisted", "hired"])).count()
    hired = db.query(Candidate).filter(Candidate.status == "hired").count()

    return {
        "funnel": [
            {"stage": "Applied", "count": total},
            {"stage": "Interview Completed", "count": completed},
            {"stage": "Shortlisted", "count": shortlisted},
            {"stage": "Hired", "count": hired},
        ]
    }


@router.get("/analytics/score-distribution")
def get_score_distribution(
    role: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get score distribution for histogram charts."""
    query = db.query(Candidate.overall_score).filter(Candidate.overall_score.isnot(None))
    if role:
        query = query.filter(Candidate.role_applied == role)

    scores = [s[0] for s in query.all()]

    # Create distribution buckets (0-10, 10-20, ..., 90-100)
    buckets = {f"{i}-{i+10}": 0 for i in range(0, 100, 10)}
    for score in scores:
        bucket_start = int(score // 10) * 10
        bucket_start = min(bucket_start, 90)
        key = f"{bucket_start}-{bucket_start + 10}"
        buckets[key] += 1

    return {
        "distribution": buckets,
        "total_scored": len(scores),
        "avg_score": round(sum(scores) / max(len(scores), 1), 2) if scores else 0,
        "min_score": min(scores) if scores else 0,
        "max_score": max(scores) if scores else 0,
    }


@router.get("/notifications")
def get_notifications(
    limit: int = Query(20, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Generate dynamic notifications from real system events."""
    from app.models.candidate import InterviewSlot, InterviewBooking

    now = datetime.now(timezone.utc)
    notifications = []

    # 1. Recent new candidates (last 7 days)
    recent_candidates = (
        db.query(Candidate)
        .filter(Candidate.created_at >= now - timedelta(days=7))
        .order_by(Candidate.created_at.desc())
        .limit(5)
        .all()
    )
    for c in recent_candidates:
        name = "Unknown"
        if c.personal_info and c.personal_info.full_name:
            name = c.personal_info.full_name
        age = _time_ago(c.created_at, now) if c.created_at else "recently"
        notifications.append({
            "id": f"new_candidate_{c.id}",
            "type": "new_candidate",
            "title": "New Candidate Applied",
            "message": f"{name} applied for the {c.role_applied} role.",
            "time": age,
            "created_at": c.created_at.isoformat() if c.created_at else now.isoformat(),
        })

    # 2. Recently completed interviews
    completed_candidates = (
        db.query(Candidate)
        .filter(Candidate.status == "completed")
        .filter(Candidate.updated_at >= now - timedelta(days=7))
        .order_by(Candidate.updated_at.desc())
        .limit(5)
        .all()
    )
    for c in completed_candidates:
        name = "Unknown"
        if c.personal_info and c.personal_info.full_name:
            name = c.personal_info.full_name
        age = _time_ago(c.updated_at, now) if c.updated_at else "recently"
        notifications.append({
            "id": f"completed_{c.id}",
            "type": "interview_completed",
            "title": "Interview Completed",
            "message": f"{name} has completed the AI screening interview for {c.role_applied}.",
            "time": age,
            "created_at": c.updated_at.isoformat() if c.updated_at else now.isoformat(),
        })

    # 3. Shortlisted candidates
    shortlisted = (
        db.query(Candidate)
        .filter(Candidate.status == "shortlisted")
        .filter(Candidate.updated_at >= now - timedelta(days=7))
        .order_by(Candidate.updated_at.desc())
        .limit(5)
        .all()
    )
    for c in shortlisted:
        name = "Unknown"
        if c.personal_info and c.personal_info.full_name:
            name = c.personal_info.full_name
        age = _time_ago(c.updated_at, now) if c.updated_at else "recently"
        notifications.append({
            "id": f"shortlisted_{c.id}",
            "type": "candidate_shortlisted",
            "title": "Candidate Shortlisted",
            "message": f"{name} has been shortlisted for the {c.role_applied} position.",
            "time": age,
            "created_at": c.updated_at.isoformat() if c.updated_at else now.isoformat(),
        })

    # 4. Upcoming interview bookings
    upcoming_bookings = (
        db.query(InterviewBooking)
        .join(InterviewSlot, InterviewBooking.slot_id == InterviewSlot.id)
        .filter(InterviewSlot.start_time >= now)
        .order_by(InterviewSlot.start_time.asc())
        .limit(5)
        .all()
    )
    for b in upcoming_bookings:
        slot = b.slot
        candidate = b.candidate
        name = "Unknown"
        if candidate and candidate.personal_info and candidate.personal_info.full_name:
            name = candidate.personal_info.full_name
        start_str = slot.start_time.strftime("%b %d at %I:%M %p") if slot else "TBD"
        notifications.append({
            "id": f"upcoming_{b.id}",
            "type": "upcoming_interview",
            "title": "Upcoming Interview",
            "message": f"Interview with {name} scheduled for {start_str}.",
            "time": _time_ago(b.created_at, now) if b.created_at else "recently",
            "created_at": b.created_at.isoformat() if b.created_at else now.isoformat(),
        })

    # Sort all notifications by created_at descending and limit
    notifications.sort(key=lambda n: n["created_at"], reverse=True)
    notifications = notifications[:limit]

    return {"notifications": notifications, "total": len(notifications)}


def _time_ago(dt: datetime, now: datetime) -> str:
    """Return a human-readable 'time ago' string."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    diff = now - dt
    seconds = int(diff.total_seconds())
    if seconds < 60:
        return "just now"
    minutes = seconds // 60
    if minutes < 60:
        return f"{minutes} min ago"
    hours = minutes // 60
    if hours < 24:
        return f"{hours} hour{'s' if hours != 1 else ''} ago"
    days = hours // 24
    if days < 7:
        return f"{days} day{'s' if days != 1 else ''} ago"
    weeks = days // 7
    return f"{weeks} week{'s' if weeks != 1 else ''} ago"

