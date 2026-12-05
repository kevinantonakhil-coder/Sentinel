from collections.abc import Generator
import os
import uuid

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.models import SchemaVersion, Workspace


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    test_db_url = os.getenv("TEST_DATABASE_URL")
    if test_db_url:
        engine = create_engine(test_db_url, pool_pre_ping=True)
    else:
        engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )

        @event.listens_for(engine, "connect")
        def _enable_sqlite_fks(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app()

    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def ocsf_schema(db_session: Session) -> SchemaVersion:
    sv = SchemaVersion(
        standard="OCSF",
        version="1.3.0",
        description="Open Cybersecurity Schema Framework v1.3",
        is_active=True,
    )
    db_session.add(sv)
    db_session.commit()
    db_session.refresh(sv)
    return sv


@pytest.fixture()
def ws_a(db_session: Session) -> Workspace:
    ws = Workspace(
        id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        slug="alpha-secops",
        name="Alpha SecOps",
        region="eu-central-1",
        retention_days=365,
    )
    db_session.add(ws)
    db_session.commit()
    db_session.refresh(ws)
    return ws


@pytest.fixture()
def ws_b(db_session: Session) -> Workspace:
    ws = Workspace(
        id=uuid.UUID("22222222-2222-2222-2222-222222222222"),
        slug="beta-secops",
        name="Beta SecOps",
        region="us-east-1",
        retention_days=180,
    )
    db_session.add(ws)
    db_session.commit()
    db_session.refresh(ws)
    return ws
