"""Public submission routes: grievance and BBO observation (no authentication required).

These endpoints are intentionally unauthenticated so QR-scanned mobile users can
submit grievances and BBO observations directly. All other APIs remain JWT
protected.
"""
from __future__ import annotations

import time
from collections import defaultdict
from pathlib import Path
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status as http_status
from sqlalchemy.orm import Session

from .. import config
from ..database import get_db
from ..models import BboReport, SocialRecord
from ..services.openrouter_vision import analyze_with_openrouter, is_valid_bbo_image

router = APIRouter(tags=["public"])

# ---------- Rate limiting (in-memory, IP based) ----------
_RATE_LIMIT_STORE: dict[str, list[float]] = defaultdict(list)
RATE_LIMIT_MAX_REQUESTS = 5
RATE_LIMIT_WINDOW_SECONDS = 60


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    client = request.client
    return client.host if client else "unknown"


def _check_rate_limit(client_ip: str) -> None:
    now = time.time()
    window_start = now - RATE_LIMIT_WINDOW_SECONDS
    timestamps = [t for t in _RATE_LIMIT_STORE[client_ip] if t > window_start]
    if len(timestamps) >= RATE_LIMIT_MAX_REQUESTS:
        _RATE_LIMIT_STORE[client_ip] = timestamps
        raise HTTPException(
            status_code=http_status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many submissions. Please try again later.",
        )
    timestamps.append(now)
    _RATE_LIMIT_STORE[client_ip] = timestamps


# ---------- Helpers ----------


def _generate_grievance_ref() -> str:
    return f"GRN-{uuid4().hex[:10].upper()}"


def _generate_bbo_ref() -> str:
    return f"BBO-PUB-{uuid4().hex[:10].upper()}"


def _save_uploaded_image(image_bytes: bytes, filename: str) -> str:
    safe_name = f"{uuid4().hex}{Path(filename).suffix or '.jpg'}"
    dest = config.UPLOAD_DIR / safe_name
    dest.write_bytes(image_bytes)
    return f"/uploads/{safe_name}"


# ---------- Public Grievance ----------


class _GrievanceIn(dict):
    """Lightweight validation wrapper for incoming public grievance JSON."""

    def __init__(self, raw: dict[str, Any]):
        super().__init__(raw)
        self.errors: list[str] = []
        self._validate(raw)

    def _validate(self, raw: dict[str, Any]) -> None:
        honeypot = raw.get("honeypot")
        if honeypot not in (None, ""):
            self.errors.append("Spam protection triggered.")
            return

        required_text = [
            ("employeeName", "Employee Name"),
            ("department", "Department / Site"),
            ("grievanceCategory", "Grievance Category"),
            ("grievanceDate", "Date Reported"),
            ("grievanceDescription", "Description"),
        ]
        for key, label in required_text:
            value = raw.get(key)
            if value is None or str(value).strip() == "":
                self.errors.append(f"{label} is required.")

        status = raw.get("grievanceStatus") or raw.get("status")
        if not status or str(status).strip() == "":
            self.errors.append("Status is required.")

    @property
    def is_valid(self) -> bool:
        return not self.errors


@router.post("/public/grievance", status_code=http_status.HTTP_201_CREATED)
async def submit_public_grievance(
    request: Request,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Public grievance submission. No authentication required."""
    client_ip = _client_ip(request)
    _check_rate_limit(client_ip)

    try:
        raw: dict[str, Any] = await request.json()
    except Exception:
        raise HTTPException(
            status_code=http_status.HTTP_400_BAD_REQUEST,
            detail="Invalid JSON payload.",
        )

    grievance = _GrievanceIn(raw)
    if not grievance.is_valid:
        raise HTTPException(
            status_code=http_status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"errors": grievance.errors},
        )

    is_anonymous = str(raw.get("isAnonymous", "false")).lower() == "true"
    employee_name = (
        "Anonymous"
        if is_anonymous
        else str(raw.get("employeeName", "")).strip()
    )
    department = str(raw.get("department", "")).strip()
    category = str(raw.get("grievanceCategory", "")).strip()
    date_reported = str(raw.get("grievanceDate", "")).strip()
    description = str(raw.get("grievanceDescription", "")).strip()
    status = str(raw.get("grievanceStatus") or raw.get("status", "Open")).strip()

    ref = _generate_grievance_ref()
    now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

    payload: dict[str, Any] = {
        "id": ref,
        "grievanceId": ref,
        "createdAt": now_iso,
        "subModuleCode": "POSH.G",
        "grievanceDate": date_reported,
        "employeeName": employee_name,
        "isAnonymous": "true" if is_anonymous else "false",
        "department": department,
        "grievanceCategory": category,
        "grievanceDescription": description,
        "grievanceStatus": status,
        "status": status,
        "source": "public-qr",
        "submittedByIp": client_ip,
    }

    row = SocialRecord(
        module_id="posh.public",
        record_data=payload,
        uploader_id=None,
    )
    db.add(row)
    db.commit()
    db.refresh(row)

    return {
        "success": True,
        "message": "Grievance submitted successfully.",
        "referenceNumber": ref,
        "grievanceId": ref,
    }


# ---------- Public Employee Name Suggestions ----------


@router.get("/public/employee-names", response_model=list[str])
def public_employee_names(
    search: str = Query(default=""),
    limit: int = Query(default=20, le=100),
    db: Session = Depends(get_db),
) -> list[str]:
    """Public employee name suggestions for grievance form autocomplete. No auth required."""
    q = (search or "").strip().lower()
    rows = (
        db.query(SocialRecord)
        .filter(SocialRecord.module_id == "employeeDetails")
        .all()
    )
    names: list[str] = []
    seen: set[str] = set()
    for r in rows:
        data = r.record_data or {}
        name = str(data.get("employeeName") or data.get("fullName") or data.get("name") or "").strip()
        if not name or name in seen:
            continue
        if q and q not in name.lower():
            continue
        seen.add(name)
        names.append(name)
        if len(names) >= limit:
            break
    return names


# ---------- Public BBO Observation ----------


@router.post("/public/bbo", status_code=http_status.HTTP_201_CREATED)
async def submit_public_bbo(
    request: Request,
    file: UploadFile = File(...),
    observationType: str = Form(...),
    behaviorCategory: str = Form(...),
    observationDescription: str = Form(""),
    immediateAction: str = Form(""),
    followUpRequired: str = Form("No"),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Public BBO observation submission with image analysis. No authentication required."""
    client_ip = _client_ip(request)
    _check_rate_limit(client_ip)

    if not file.filename:
        raise HTTPException(
            status_code=http_status.HTTP_400_BAD_REQUEST,
            detail="No image file provided.",
        )

    content = await file.read()
    content_type = file.content_type or "image/jpeg"

    ok, error = is_valid_bbo_image(file.filename, content_type, len(content))
    if not ok:
        raise HTTPException(
            status_code=http_status.HTTP_400_BAD_REQUEST,
            detail=error,
        )

    try:
        analysis = await analyze_with_openrouter(content, content_type)
    except RuntimeError as exc:
        raise HTTPException(status_code=http_status.HTTP_502_BAD_GATEWAY, detail=str(exc))

    image_url = _save_uploaded_image(content, file.filename)
    ref = _generate_bbo_ref()

    report = BboReport(
        report_id=ref,
        observation_type=analysis["observationType"],
        behavior_category=analysis["behaviorCategory"],
        risk_level=analysis["riskLevel"],
        risk_score=analysis["riskScore"],
        confidence=analysis["confidence"],
        observation_description=analysis["observationDescription"],
        immediate_action=analysis["immediateAction"],
        follow_up_required=analysis["followUpRequired"],
        detected_features=analysis["detectedFeatures"],
        category_scores=analysis["categoryScores"],
        visual_metrics=analysis["visualMetrics"],
        analysis_engine=analysis["analysisEngine"],
        analysis_summary=analysis["analysisSummary"],
        image_filename=file.filename,
        image_url=image_url,
        created_by_id=None,
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    return {
        "success": True,
        "message": "BBO observation submitted successfully.",
        "referenceNumber": ref,
        "reportId": ref,
        "observationType": analysis["observationType"],
        "behaviorCategory": analysis["behaviorCategory"],
        "riskLevel": analysis["riskLevel"],
        "riskScore": analysis["riskScore"],
        "confidence": analysis["confidence"],
        "analysisSummary": analysis["analysisSummary"],
        "detectedFeatures": analysis["detectedFeatures"],
        "previewUrl": image_url,
    }
