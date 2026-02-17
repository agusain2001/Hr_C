"""Pytest configuration and fixtures for HR Chatbot tests."""
import pytest
import asyncio
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.database import engine, Base, get_db
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker

# Use in-memory SQLite for tests
TEST_DB_URL = "sqlite+aiosqlite:///./test_hr_chatbot.db"
test_engine = create_async_engine(TEST_DB_URL, echo=False)
TestSession = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)


async def override_get_db():
    async with TestSession() as session:
        yield session


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(scope="session")
def event_loop():
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest.fixture(scope="session", autouse=True)
async def setup_db():
    """Create all tables before tests, drop after."""
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest.fixture
async def client():
    """Async test client."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest.fixture
async def admin_token(client: AsyncClient):
    """Get admin JWT token for authenticated requests."""
    # First, create admin user via startup event
    from app.core.security import hash_password
    from app.models.user import User
    import uuid

    async with TestSession() as session:
        from sqlalchemy import select
        result = await session.execute(select(User).where(User.email == "test@admin.com"))
        if not result.scalar_one_or_none():
            admin = User(
                id=str(uuid.uuid4()), email="test@admin.com",
                full_name="Test Admin", hashed_password=hash_password("testpass123"),
                role="admin", is_active=True,
            )
            session.add(admin)
            await session.commit()

    response = await client.post("/api/v1/auth/login", json={"email": "test@admin.com", "password": "testpass123"})
    return response.json()["access_token"]


@pytest.fixture
def auth_headers(admin_token: str):
    """Authorization headers with admin token."""
    return {"Authorization": f"Bearer {admin_token}"}
