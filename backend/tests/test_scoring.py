"""Tests for scoring endpoints."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_get_scored_candidates(client: AsyncClient, auth_headers: dict):
    """Test retrieving scored candidates list."""
    response = await client.get("/api/v1/scoring/candidates", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "candidates" in data


@pytest.mark.asyncio
async def test_get_scored_candidates_by_role(client: AsyncClient, auth_headers: dict):
    """Test filtering scored candidates by role."""
    response = await client.get("/api/v1/scoring/candidates",
                                headers=auth_headers,
                                params={"role": "Software Developer"})
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_top_candidates(client: AsyncClient, auth_headers: dict):
    """Test getting top candidates."""
    response = await client.get("/api/v1/scoring/top-candidates",
                                headers=auth_headers,
                                params={"limit": 10})
    assert response.status_code == 200
    data = response.json()
    assert "candidates" in data


@pytest.mark.asyncio
async def test_rank_all(client: AsyncClient, auth_headers: dict):
    """Test batch ranking of all candidates."""
    response = await client.post("/api/v1/scoring/rank-all", headers=auth_headers)
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_scoring_requires_auth(client: AsyncClient):
    """Test that scoring endpoints require authentication."""
    response = await client.get("/api/v1/scoring/candidates")
    assert response.status_code == 401
