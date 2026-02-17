"""Tests for authentication endpoints."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_root_endpoint(client: AsyncClient):
    """Test root endpoint returns app info."""
    response = await client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["app"] == "HR Chatbot System"
    assert data["status"] == "running"


@pytest.mark.asyncio
async def test_health_endpoint(client: AsyncClient):
    """Test health check endpoint."""
    response = await client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "database" in data


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient, admin_token: str):
    """Test successful login returns JWT token."""
    response = await client.post("/api/v1/auth/login", json={
        "email": "test@admin.com", "password": "testpass123"
    })
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "test@admin.com"
    assert data["user"]["role"] == "admin"


@pytest.mark.asyncio
async def test_login_wrong_password(client: AsyncClient):
    """Test login with wrong password fails."""
    response = await client.post("/api/v1/auth/login", json={
        "email": "test@admin.com", "password": "wrongpassword"
    })
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_login_nonexistent_user(client: AsyncClient):
    """Test login with nonexistent user fails."""
    response = await client.post("/api/v1/auth/login", json={
        "email": "nobody@test.com", "password": "password123"
    })
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_register_user(client: AsyncClient, auth_headers: dict):
    """Test user registration (admin-only)."""
    response = await client.post("/api/v1/auth/register", json={
        "email": "newuser@test.com", "full_name": "New User",
        "password": "newpass123", "role": "hr_executive"
    }, headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "newuser@test.com"
    assert data["role"] == "hr_executive"


@pytest.mark.asyncio
async def test_register_without_auth(client: AsyncClient):
    """Test that registration requires admin auth."""
    response = await client.post("/api/v1/auth/register", json={
        "email": "unauth@test.com", "full_name": "Unauth",
        "password": "pass123", "role": "viewer"
    })
    assert response.status_code == 401
