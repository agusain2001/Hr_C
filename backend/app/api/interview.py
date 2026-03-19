"""
Interview API routes — chatbot conversation endpoints.
"""

import os
import uuid
import logging
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.chatbot.engine import interview_engine
from app.services.profile_generator import profile_generator
from app.schemas.schemas import (
    InterviewStartRequest, InterviewStartResponse,
    InterviewRespondRequest, InterviewRespondResponse,
    InterviewGoBackRequest, InterviewGoBackResponse,
    InterviewStatusResponse, InterviewSubmitRequest, InterviewSubmitResponse,
)
from app.config import settings

logger = logging.getLogger("hr_chatbot.interview")
router = APIRouter(prefix="/interview", tags=["Interview"])


@router.post("/start", response_model=InterviewStartResponse)
def start_interview(request: InterviewStartRequest):
    """Start a new interview session."""
    logger.info(f"Interview started: role={request.role} email={request.candidate_email}")
    result = interview_engine.start_session(
        role=request.role,
        candidate_email=request.candidate_email,
    )
    logger.info(f"Session created: {result.get('session_id')} total_questions={result.get('total_questions')}")
    return InterviewStartResponse(**result)


@router.post("/respond", response_model=InterviewRespondResponse)
def respond_to_question(request: InterviewRespondRequest):
    """Submit an answer to the current question."""
    result = interview_engine.process_response(
        session_id=request.session_id,
        answer=request.answer,
    )
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])

    return InterviewRespondResponse(**result)


@router.post("/go-back", response_model=InterviewGoBackResponse)
def go_back(request: InterviewGoBackRequest):
    """Go back to the previous question."""
    result = interview_engine.go_back(session_id=request.session_id)
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])

    return InterviewGoBackResponse(**result)


@router.post("/upload-document")
async def upload_document(
    session_id: str = Form(...),
    document_type: str = Form(default="resume"),
    file: UploadFile = File(...),
):
    """Upload a document (resume, certificate, portfolio)."""
    # Validate file type
    allowed_types = {
        "application/pdf", "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Only PDF, DOC, and DOCX files are allowed.")

    # Check file size
    contents = await file.read()
    max_size = settings.MAX_FILE_SIZE_MB * 1024 * 1024
    if len(contents) > max_size:
        raise HTTPException(status_code=400, detail=f"File size exceeds {settings.MAX_FILE_SIZE_MB}MB limit.")

    # Verify session exists
    session = interview_engine.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    # Save file
    upload_dir = os.path.join(settings.UPLOAD_DIR, session_id)
    os.makedirs(upload_dir, exist_ok=True)

    ext = os.path.splitext(file.filename)[1] if file.filename else ".pdf"
    filename = f"{document_type}_{uuid.uuid4().hex[:8]}{ext}"
    filepath = os.path.join(upload_dir, filename)

    with open(filepath, "wb") as f:
        f.write(contents)

    logger.info(f"Document uploaded: session={session_id} type={document_type} file={filename} size={len(contents)} bytes")
    return {
        "file_url": filepath,
        "file_name": filename,
        "document_type": document_type,
        "message": f"{document_type.title()} uploaded successfully.",
    }


@router.post("/submit", response_model=InterviewSubmitResponse)
def submit_interview(request: InterviewSubmitRequest, db: Session = Depends(get_db)):
    """Submit the completed interview for profile generation and scoring."""
    from app.models.candidate import Candidate

    session_data = interview_engine.submit_interview(request.session_id)
    if "error" in session_data:
        raise HTTPException(status_code=400, detail=session_data["error"])

    # Check if profile was already generated for this session (prevents duplicates)
    existing = db.query(Candidate).filter(Candidate.session_id == request.session_id).first()
    if existing:
        logger.info(f"Profile already exists for session={request.session_id} candidate_id={existing.id}")
        return InterviewSubmitResponse(
            candidate_id=existing.id,
            message="Interview already submitted. Profile was previously generated.",
            profile_generation_started=True,
        )

    # Generate profile and save to database
    try:
        candidate_id = profile_generator.generate_profile(db, session_data)
        logger.info(f"Interview submitted: session={request.session_id} candidate_id={candidate_id}")
        return InterviewSubmitResponse(
            candidate_id=candidate_id,
            message="Interview submitted successfully! Profile generated and scoring complete.",
            profile_generation_started=True,
        )
    except Exception as e:
        logger.error(f"Profile generation failed: session={request.session_id} error={e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Profile generation failed: {str(e)}")


@router.get("/status/{session_id}", response_model=InterviewStatusResponse)
def get_interview_status(session_id: str):
    """Get the current interview status."""
    result = interview_engine.get_status(session_id)
    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])

    return InterviewStatusResponse(**result)
