"""
Interview Scheduling API routes.
"""

import logging
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import Optional

from app.database import get_db
from app.core.security import get_current_user, require_role
from app.models.user import User
from app.models.candidate import InterviewSlot, InterviewBooking, Candidate
from app.schemas.schemas import (
    SlotCreate, SlotResponse, BookSlotRequest, BookingResponse, RescheduleRequest,
)

logger = logging.getLogger("hr_chatbot.scheduling")
router = APIRouter(prefix="/scheduling", tags=["Scheduling"])


@router.get("/available-slots")
def get_available_slots(
    role: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """Get available interview slots."""
    query = db.query(InterviewSlot).filter(
        InterviewSlot.is_booked == False,
        InterviewSlot.start_time > datetime.now(timezone.utc),
    )
    if role:
        query = query.filter(
            (InterviewSlot.role == role) | (InterviewSlot.role.is_(None))
        )

    slots = query.order_by(InterviewSlot.start_time).all()
    return {
        "slots": [
            {
                "id": s.id,
                "start_time": s.start_time.isoformat(),
                "end_time": s.end_time.isoformat(),
                "interviewer_name": s.interviewer_name,
                "role": s.role,
            }
            for s in slots
        ]
    }


@router.post("/create-slots")
def create_slots(
    slots: list[SlotCreate],
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin", "hr_manager")),
):
    """Create interview time slots."""
    created = []
    for slot_data in slots:
        slot = InterviewSlot(
            start_time=slot_data.start_time,
            end_time=slot_data.end_time,
            interviewer_name=slot_data.interviewer_name,
            interviewer_email=slot_data.interviewer_email,
            role=slot_data.role,
        )
        db.add(slot)
        db.flush()
        created.append({"id": slot.id, "start_time": slot.start_time.isoformat()})

    db.commit()
    logger.info(f"Slots created: {len(created)} by={current_user.email}")
    return {"message": f"{len(created)} slots created", "slots": created}


@router.post("/book-slot")
def book_slot(
    request: BookSlotRequest,
    db: Session = Depends(get_db),
):
    """Book an interview slot for a candidate."""
    # Verify slot exists and is available
    slot = db.query(InterviewSlot).filter(
        InterviewSlot.id == request.slot_id,
        InterviewSlot.is_booked == False,
    ).first()
    if not slot:
        raise HTTPException(status_code=404, detail="Slot not available or not found")

    # Verify candidate exists
    candidate = db.query(Candidate).filter(Candidate.id == request.candidate_id).first()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    # Check for existing bookings
    existing = db.query(InterviewBooking).filter(
        InterviewBooking.candidate_id == request.candidate_id,
        InterviewBooking.status == "confirmed",
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Candidate already has a confirmed booking")

    # Create booking
    booking = InterviewBooking(
        slot_id=slot.id,
        candidate_id=candidate.id,
        status="confirmed",
    )
    slot.is_booked = True

    db.add(booking)
    db.commit()
    db.refresh(booking)

    logger.info(f"Slot booked: booking={booking.id} candidate={candidate.id} slot={slot.id}")
    return {
        "booking_id": booking.id,
        "candidate_id": candidate.id,
        "slot": {
            "start_time": slot.start_time.isoformat(),
            "end_time": slot.end_time.isoformat(),
            "interviewer_name": slot.interviewer_name,
        },
        "status": "confirmed",
        "message": "Interview slot booked successfully",
    }


@router.post("/reschedule")
def reschedule(
    request: RescheduleRequest,
    db: Session = Depends(get_db),
):
    """Reschedule an interview."""
    booking = db.query(InterviewBooking).options(
        joinedload(InterviewBooking.slot),
    ).filter(InterviewBooking.id == request.booking_id).first()

    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    # Free old slot
    old_slot = booking.slot
    old_slot.is_booked = False

    # Book new slot
    new_slot = db.query(InterviewSlot).filter(
        InterviewSlot.id == request.new_slot_id,
        InterviewSlot.is_booked == False,
    ).first()
    if not new_slot:
        raise HTTPException(status_code=404, detail="New slot not available")

    new_slot.is_booked = True
    booking.slot_id = new_slot.id
    booking.status = "rescheduled"
    booking.notes = request.reason

    db.commit()

    return {
        "message": "Interview rescheduled",
        "booking_id": booking.id,
        "old_slot": {"start_time": old_slot.start_time.isoformat()},
        "new_slot": {"start_time": new_slot.start_time.isoformat()},
    }


@router.get("/interviews")
def list_interviews(
    from_date: Optional[str] = None,
    to_date: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List scheduled interviews."""
    query = db.query(InterviewBooking).options(
        joinedload(InterviewBooking.slot),
        joinedload(InterviewBooking.candidate),
    ).filter(InterviewBooking.status.in_(["confirmed", "rescheduled"]))

    bookings = query.all()

    result = []
    for b in bookings:
        candidate_name = None
        if b.candidate and b.candidate.personal_info:
            candidate_name = b.candidate.personal_info.full_name

        result.append({
            "booking_id": b.id,
            "candidate_id": b.candidate_id,
            "candidate_name": candidate_name,
            "status": b.status,
            "start_time": b.slot.start_time.isoformat() if b.slot else None,
            "end_time": b.slot.end_time.isoformat() if b.slot else None,
            "interviewer": b.slot.interviewer_name if b.slot else None,
        })

    return {"interviews": result, "total": len(result)}


@router.delete("/bookings/{booking_id}")
def cancel_booking(
    booking_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin", "hr_manager")),
):
    """Cancel an interview booking."""
    booking = db.query(InterviewBooking).options(
        joinedload(InterviewBooking.slot),
    ).filter(InterviewBooking.id == booking_id).first()

    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    # Free the slot
    if booking.slot:
        booking.slot.is_booked = False

    booking.status = "cancelled"
    db.commit()

    logger.info(f"Booking cancelled: {booking_id} by={current_user.email}")
    return {"message": "Booking cancelled", "booking_id": booking_id}
