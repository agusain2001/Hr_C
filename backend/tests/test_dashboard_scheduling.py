"""Tests for dashboard and scheduling endpoints."""
import pytest
from httpx import AsyncClient


# ─── Dashboard ───
@pytest.mark.asyncio
async def test_dashboard_stats(client: AsyncClient, auth_headers: dict):
    """Test dashboard statistics endpoint."""
    response = await client.get("/api/v1/dashboard/stats", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "total_candidates" in data
    assert "by_status" in data
    assert "by_role" in data
    assert "completion_rate" in data


@pytest.mark.asyncio
async def test_dashboard_activity(client: AsyncClient, auth_headers: dict):
    """Test recent activity endpoint."""
    response = await client.get("/api/v1/dashboard/recent-activity",
                                headers=auth_headers, params={"limit": 10})
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_dashboard_funnel(client: AsyncClient, auth_headers: dict):
    """Test funnel analytics endpoint."""
    response = await client.get("/api/v1/dashboard/analytics/funnel", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "funnel" in data


@pytest.mark.asyncio
async def test_dashboard_score_distribution(client: AsyncClient, auth_headers: dict):
    """Test score distribution analytics."""
    response = await client.get("/api/v1/dashboard/analytics/score-distribution",
                                headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "distribution" in data


@pytest.mark.asyncio
async def test_dashboard_requires_auth(client: AsyncClient):
    """Test that dashboard requires authentication."""
    response = await client.get("/api/v1/dashboard/stats")
    assert response.status_code == 401


# ─── Scheduling ───
@pytest.mark.asyncio
async def test_get_available_slots(client: AsyncClient, auth_headers: dict):
    """Test getting available interview slots."""
    response = await client.get("/api/v1/scheduling/available-slots", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "slots" in data


@pytest.mark.asyncio
async def test_create_slot(client: AsyncClient, auth_headers: dict):
    """Test creating an interview slot."""
    response = await client.post("/api/v1/scheduling/create-slots", headers=auth_headers,
                                 json=[{
                                     "start_time": "2026-03-01T10:00:00",
                                     "end_time": "2026-03-01T11:00:00",
                                     "interviewer_name": "John HR",
                                     "interviewer_email": "john@company.com",
                                     "role": "Software Developer"
                                 }])
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_list_interviews(client: AsyncClient, auth_headers: dict):
    """Test listing scheduled interviews."""
    response = await client.get("/api/v1/scheduling/interviews", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "interviews" in data


@pytest.mark.asyncio
async def test_scheduling_requires_auth(client: AsyncClient):
    """Test that scheduling requires authentication."""
    response = await client.get("/api/v1/scheduling/available-slots")
    assert response.status_code == 401
