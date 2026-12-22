"""Pydantic v2 schemas for request/response validation."""
from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


# ---------- Auth ----------

class UserRegisterIn(BaseModel):
    fullName: str = Field(min_length=1, max_length=255)
    email: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=6, max_length=128)
    company: str = Field(default="")
    role: str = Field(default="employee")
    sector: str = Field(default="")


class UserSignInIn(BaseModel):
    email: str = Field(min_length=1, max_length=255)
    password: str


class UserOut(BaseModel):
    id: str
    fullName: str
    email: str
    company: str
    role: str
    sector: str
    joinedAt: str | None = None
    lastLoginAt: str | None = None

    model_config = ConfigDict(from_attributes=True)


class AuthPayloadOut(BaseModel):
    user: UserOut
    accessToken: str
    tokenType: str = "Bearer"
    database: str


class StatusOut(BaseModel):
    database: str
    registeredUsers: int


# ---------- Social records ----------

class SocialRecordOut(BaseModel):
    id: str
    createdAt: str | None = None
    moduleId: str | None = None
    data: dict[str, Any] = Field(default_factory=dict)

    model_config = ConfigDict(from_attributes=True)


class SocialRecordListOut(BaseModel):
    records: list[SocialRecordOut]
    count: int


class BulkUpsertIn(BaseModel):
    records: list[dict[str, Any]]


class BulkUpsertOut(BaseModel):
    imported: int
    upserted: int
    message: str


# ---------- Employee search ----------

class EmployeeSearchOut(BaseModel):
    records: list[dict[str, Any]]
    count: int


# ---------- Excel import ----------

class ExcelImportOut(BaseModel):
    status: str
    imported_count: int
    records: list[dict[str, Any]]
    message: str


# ---------- Upload ----------

class UploadOut(BaseModel):
    filename: str
    url: str


# ---------- BBO AI Analysis ----------

class BboAnalyzeIn(BaseModel):
    pass  # multipart form data


class BboAnalyzeOut(BaseModel):
    observationType: str
    behaviorCategory: str
    observationDescription: str
    immediateAction: str
    followUpRequired: str
    confidence: int
    riskLevel: str
    riskScore: int
    analysisSummary: str
    analysisEngine: str
    detectedFeatures: list[str] = Field(default_factory=list)
    categoryScores: list[dict[str, Any]] = Field(default_factory=list)
    visualMetrics: dict[str, Any] | None = None
    previewUrl: str


class BboReportOut(BaseModel):
    id: str
    reportId: str
    observationType: str
    behaviorCategory: str
    riskLevel: str
    riskScore: int
    confidence: int
    observationDescription: str
    immediateAction: str
    followUpRequired: str
    detectedFeatures: list[str] = Field(default_factory=list)
    categoryScores: list[dict[str, Any]] = Field(default_factory=list)
    visualMetrics: dict[str, Any] | None = None
    analysisEngine: str
    analysisSummary: str
    imageFilename: str
    imageUrl: str
    createdBy: str | None = None
    createdAt: str | None = None
    updatedAt: str | None = None

    model_config = ConfigDict(from_attributes=True)


class BboReportListOut(BaseModel):
    reports: list[BboReportOut]
    count: int
