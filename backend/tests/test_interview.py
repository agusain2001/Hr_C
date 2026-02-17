"""Tests for interview endpoints."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_start_interview(client: AsyncClient):
    """Test starting a new interview."""
    response = await client.post("/api/v1/interview/start", json={
        "role": "Software Developer"
    })
    assert response.status_code == 200
    data = response.json()
    assert "session_id" in data
    assert data["total_questions"] > 0
    assert "question" in data or "next_question" in data or "first_question" in data


@pytest.mark.asyncio
async def test_start_interview_with_email(client: AsyncClient):
    """Test starting interview with candidate email."""
    response = await client.post("/api/v1/interview/start", json={
        "role": "Marketing", "candidate_email": "candidate@example.com"
    })
    assert response.status_code == 200
    data = response.json()
    assert "session_id" in data


@pytest.mark.asyncio
async def test_respond_to_interview(client: AsyncClient):
    """Test responding to an interview question."""
    # Start interview
    start = await client.post("/api/v1/interview/start", json={"role": "Data Analyst"})
    session_id = start.json()["session_id"]

    # Respond with a name
    response = await client.post("/api/v1/interview/respond", json={
        "session_id": session_id, "answer": "Jane Smith"
    })
    assert response.status_code == 200
    data = response.json()
    assert data["current_question_number"] == 2
    assert data["progress_percentage"] > 0
    assert data["can_go_back"] is True


@pytest.mark.asyncio
async def test_go_back_in_interview(client: AsyncClient):
    """Test go-back functionality during interview."""
    # Start and answer first question
    start = await client.post("/api/v1/interview/start", json={"role": "Sales"})
    session_id = start.json()["session_id"]
    await client.post("/api/v1/interview/respond", json={"session_id": session_id, "answer": "Bob"})

    # Go back
    response = await client.post("/api/v1/interview/go-back", json={"session_id": session_id})
    assert response.status_code == 200
    data = response.json()
    assert data["current_question_number"] == 1


@pytest.mark.asyncio
async def test_interview_status(client: AsyncClient):
    """Test checking interview status."""
    start = await client.post("/api/v1/interview/start", json={"role": "HR"})
    session_id = start.json()["session_id"]

    response = await client.get(f"/api/v1/interview/status/{session_id}")
    assert response.status_code == 200
    data = response.json()
    assert data["is_complete"] is False


@pytest.mark.asyncio
async def test_invalid_session_id(client: AsyncClient):
    """Test responding with invalid session ID."""
    response = await client.post("/api/v1/interview/respond", json={
        "session_id": "nonexistent-session", "answer": "Hello"
    })
    assert response.status_code in [400, 404]
