import json
import redis
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .db import Base, engine, get_db
from .models import (
    DetectionRuleModel,
    InvestigationModel,
    SecurityEventModel,
    ThreatIndicatorModel,
)
from .schemas import EventCreate, IndicatorCreate, InvestigationCreate, RuleCreate
from .worker import INGESTION_QUEUE

Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.app_name, version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/v1/health")
def health():
    return {"status": "ok", "service": settings.app_name}


@app.get("/api/v1/events")
def list_events(workspace_id: str | None = None, db: Session = Depends(get_db)):
    stmt = select(SecurityEventModel).order_by(SecurityEventModel.timestamp.desc())
    if workspace_id and workspace_id != "all":
        stmt = stmt.where(SecurityEventModel.workspace_id == workspace_id)
    rows = db.execute(stmt).scalars().all()
    return {"data": rows, "total": len(rows)}


@app.post("/api/v1/events/ingest", status_code=202)
def ingest_event(payload: EventCreate, db: Session = Depends(get_db)):
    event = SecurityEventModel(**payload.model_dump())
    db.add(event)
    db.commit()
    try:
        r = redis.Redis.from_url(settings.redis_url, decode_responses=True)
        r.rpush(INGESTION_QUEUE, json.dumps({"id": payload.id, "action": payload.action}))
    except Exception:
        pass
    return {"accepted": True, "id": payload.id}


@app.get("/api/v1/investigations")
def list_investigations(workspace_id: str | None = None, db: Session = Depends(get_db)):
    stmt = select(InvestigationModel).order_by(InvestigationModel.updated_at.desc())
    if workspace_id and workspace_id != "all":
        stmt = stmt.where(InvestigationModel.workspace_id == workspace_id)
    rows = db.execute(stmt).scalars().all()
    return {"data": rows, "total": len(rows)}


@app.post("/api/v1/investigations", status_code=201)
def create_investigation(payload: InvestigationCreate, db: Session = Depends(get_db)):
    inv = InvestigationModel(**payload.model_dump())
    db.add(inv)
    db.commit()
    db.refresh(inv)
    return {"data": inv}


@app.get("/api/v1/rules")
def list_rules(db: Session = Depends(get_db)):
    rows = db.execute(select(DetectionRuleModel)).scalars().all()
    return {"data": rows, "total": len(rows)}


@app.post("/api/v1/rules", status_code=201)
def create_rule(payload: RuleCreate, db: Session = Depends(get_db)):
    rule = DetectionRuleModel(**payload.model_dump())
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return {"data": rule}


@app.get("/api/v1/indicators")
def list_indicators(db: Session = Depends(get_db)):
    rows = db.execute(select(ThreatIndicatorModel)).scalars().all()
    return {"data": rows, "total": len(rows)}


@app.post("/api/v1/indicators", status_code=201)
def create_indicator(payload: IndicatorCreate, db: Session = Depends(get_db)):
    exists = db.get(ThreatIndicatorModel, payload.id)
    if exists:
        raise HTTPException(status_code=409, detail="Indicator ID already exists")
    ioc = ThreatIndicatorModel(**payload.model_dump())
    db.add(ioc)
    db.commit()
    db.refresh(ioc)
    return {"data": ioc}
