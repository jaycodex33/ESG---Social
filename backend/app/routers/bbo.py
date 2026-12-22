"""BBO (Behavior Based Observation) AI image analysis + report routes."""
from __future__ import annotations

from pathlib import Path
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status as http_status
from sqlalchemy.orm import Session

from .. import config
from ..auth import get_current_user
from ..database import get_db
from ..models import BboReport, User
from ..schemas import BboAnalyzeOut, BboReportListOut, BboReportOut
from ..services.openrouter_vision import analyze_with_openrouter, is_valid_bbo_image

router = APIRouter(tags=["bbo"])


def _generate_report_id() -> str:
    return f"BBO-{uuid4().hex[:12].upper()}"


def _save_uploaded_image(image_bytes: bytes, filename: str) -> str:
    """Persist image bytes to the uploads dir and return a server URL path."""
    safe_name = f"{uuid4().hex}{Path(filename).suffix or '.jpg'}"
    dest = config.UPLOAD_DIR / safe_name
    dest.write_bytes(image_bytes)
    return f"/uploads/{safe_name}"


@router.post("/analyze-image", response_model=BboAnalyzeOut)
async def analyze_bbo_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    if not file.filename:
        raise HTTPException(status_code=http_status.HTTP_400_BAD_REQUEST, detail="No file provided")

    content = await file.read()
    content_type = file.content_type or "image/jpeg"

    ok, error = is_valid_bbo_image(file.filename, content_type, len(content))
    if not ok:
        raise HTTPException(status_code=http_status.HTTP_400_BAD_REQUEST, detail=error)

    try:
        analysis = await analyze_with_openrouter(content, content_type)
    except RuntimeError as exc:
        raise HTTPException(status_code=http_status.HTTP_502_BAD_GATEWAY, detail=str(exc))

    image_url = _save_uploaded_image(content, file.filename)
    report_id = _generate_report_id()

    report = BboReport(
        report_id=report_id,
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
        created_by_id=current_user.id,
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    return BboAnalyzeOut(
        observationType=analysis["observationType"],
        behaviorCategory=analysis["behaviorCategory"],
        observationDescription=analysis["observationDescription"],
        immediateAction=analysis["immediateAction"],
        followUpRequired=analysis["followUpRequired"],
        confidence=analysis["confidence"],
        riskLevel=analysis["riskLevel"],
        riskScore=analysis["riskScore"],
        analysisSummary=analysis["analysisSummary"],
        analysisEngine=analysis["analysisEngine"],
        detectedFeatures=analysis["detectedFeatures"],
        categoryScores=analysis["categoryScores"],
        visualMetrics=analysis["visualMetrics"],
        previewUrl=image_url,
    )


@router.get("/reports", response_model=BboReportListOut)
def list_bbo_reports(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    rows = db.query(BboReport).order_by(BboReport.created_at.desc()).all()
    return BboReportListOut(reports=[BboReportOut.model_validate(r) for r in rows], count=len(rows))


@router.get("/reports/{report_id}", response_model=BboReportOut)
def get_bbo_report(
    report_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    report = db.query(BboReport).filter(BboReport.report_id == report_id).first()
    if report is None:
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="BBO report not found")
    return BboReportOut.model_validate(report)


@router.put("/reports/{report_id}", response_model=BboReportOut)
def update_bbo_report(
    report_id: str,
    payload: dict[str, Any],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    report = db.query(BboReport).filter(BboReport.report_id == report_id).first()
    if report is None:
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="BBO report not found")

    field_map = {
        "observationType": "observation_type",
        "behaviorCategory": "behavior_category",
        "riskLevel": "risk_level",
        "riskScore": "risk_score",
        "confidence": "confidence",
        "observationDescription": "observation_description",
        "immediateAction": "immediate_action",
        "followUpRequired": "follow_up_required",
        "detectedFeatures": "detected_features",
        "categoryScores": "category_scores",
        "visualMetrics": "visual_metrics",
        "analysisEngine": "analysis_engine",
        "analysisSummary": "analysis_summary",
        "imageFilename": "image_filename",
        "imageUrl": "image_url",
    }
    for camel, snake in field_map.items():
        if camel in payload:
            setattr(report, snake, payload[camel])

    db.add(report)
    db.commit()
    db.refresh(report)
    return BboReportOut.model_validate(report)


@router.delete("/reports/{report_id}", status_code=http_status.HTTP_200_OK)
def delete_bbo_report(
    report_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    report = db.query(BboReport).filter(BboReport.report_id == report_id).first()
    if report is None:
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="BBO report not found")
    db.delete(report)
    db.commit()
    return {"message": f"BBO report {report_id} deleted."}
