"""Tests for candidate management endpoints."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_list_candidates_empty(client: AsyncClient, auth_headers: dict):
    """Test listing candidates when none exist."""
    response = await client.get("/api/v1/candidates", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "data" in data
    assert "total" in data
    assert isinstance(data["data"], list)


@pytest.mark.asyncio
async def test_list_candidates_with_pagination(client: AsyncClient, auth_headers: dict):
    """Test candidate listing with pagination params."""
    response = await client.get("/api/v1/candidates", headers=auth_headers,
                                params={"page": 1, "per_page": 10})
    assert response.status_code == 200
    data = response.json()
    assert data["page"] == 1
    assert data["per_page"] == 10


@pytest.mark.asyncio
async def test_list_candidates_with_filters(client: AsyncClient, auth_headers: dict):
    """Test candidate listing with role and status filters."""
    response = await client.get("/api/v1/candidates", headers=auth_headers,
                                params={"role": "Software Developer", "status": "completed"})
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_list_candidates_with_search(client: AsyncClient, auth_headers: dict):
    """Test candidate listing with search query."""
    response = await client.get("/api/v1/candidates", headers=auth_headers,
                                params={"search": "John"})
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_get_nonexistent_candidate(client: AsyncClient, auth_headers: dict):
    """Test getting a candidate that doesn't exist."""
    response = await client.get("/api/v1/candidates/nonexistent-id", headers=auth_headers)
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_candidates_require_auth(client: AsyncClient):
    """Test that candidate endpoints require authentication."""
    response = await client.get("/api/v1/candidates")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_export_candidates(client: AsyncClient, auth_headers: dict):
    """Test CSV export endpoint."""
    response = await client.post("/api/v1/candidates/export",
                                 json={"candidate_ids": [], "format": "csv"},
                                 headers=auth_headers)
    assert response.status_code == 200
