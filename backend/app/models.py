"""SQLAlchemy 2.x models for the SUTAIN 360 ESG Social backend.

Users and modules are concrete tables. Social records use a generic JSONB
`record_data` column so any module schema can be stored without migrations.
"""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import DeclarativeBase, relationship

from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(255), nullable=False)
    password_hash = Column(Text, nullable=False)
    company = Column(String(255), nullable=False, default="")
    role = Column(String(100), nullable=False, default="employee")
    sector = Column(String(100), nullable=False, default="")
    joined_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    last_login_at = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    records = relationship("SocialRecord", back_populates="uploader", cascade="all, delete-orphan")


class Module(Base):
    __tablename__ = "modules"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    module_id = Column(String(100), unique=True, nullable=False, index=True)
    name = Column(String(255), nullable=False)
    short_name = Column(String(100), nullable=False, default="")
    subtitle = Column(Text, nullable=False, default="")
    badge_label = Column(String(100), nullable=False, default="")
    pillar = Column(String(50), nullable=False, default="social")
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    records = relationship("SocialRecord", back_populates="module", cascade="all, delete-orphan")


class SocialRecord(Base):
    __tablename__ = "social_records"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    module_id = Column(String(100), ForeignKey("modules.module_id"), nullable=False, index=True)
    record_data = Column(JSONB, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    uploader_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    uploader = relationship("User", back_populates="records", foreign_keys=[uploader_id])
    module = relationship("Module", back_populates="records", foreign_keys=[module_id])

    @property
    def record_id(self) -> str:
        """Business id stored inside the JSON payload."""
        return str(self.record_data.get("id", self.id))

    def to_dict(self) -> dict[str, Any]:
        data = dict(self.record_data)
        data["id"] = self.record_id
        data["createdAt"] = data.get("createdAt") or self.created_at.isoformat()
        return data


class BboReport(Base):
    __tablename__ = "bbo_reports"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    report_id = Column(String(100), unique=True, nullable=False, index=True)
    observation_type = Column(String(50), nullable=False)
    behavior_category = Column(String(100), nullable=False)
    risk_level = Column(String(20), nullable=False)
    risk_score = Column(Integer, nullable=False, default=0)
    confidence = Column(Integer, nullable=False, default=0)
    observation_description = Column(Text, nullable=False)
    immediate_action = Column(Text, nullable=False, default="")
    follow_up_required = Column(String(10), nullable=False, default="No")
    detected_features = Column(JSONB, nullable=False, default=list)
    category_scores = Column(JSONB, nullable=False, default=list)
    visual_metrics = Column(JSONB, nullable=True)
    analysis_engine = Column(String(50), nullable=False, default="Backend Vision AI")
    analysis_summary = Column(Text, nullable=False, default="")
    image_filename = Column(String(255), nullable=False, default="")
    image_url = Column(String(500), nullable=False, default="")
    created_by_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    created_by = relationship("User", foreign_keys=[created_by_id])

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": str(self.id),
            "reportId": self.report_id,
            "observationType": self.observation_type,
            "behaviorCategory": self.behavior_category,
            "riskLevel": self.risk_level,
            "riskScore": self.risk_score,
            "confidence": self.confidence,
            "observationDescription": self.observation_description,
            "immediateAction": self.immediate_action,
            "followUpRequired": self.follow_up_required,
            "detectedFeatures": self.detected_features or [],
            "categoryScores": self.category_scores or [],
            "visualMetrics": self.visual_metrics,
            "analysisEngine": self.analysis_engine,
            "analysisSummary": self.analysis_summary,
            "imageFilename": self.image_filename,
            "imageUrl": self.image_url,
            "createdBy": str(self.created_by_id) if self.created_by_id else None,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
        }
