"""Social records routes: CRUD, bulk upsert, employee search, Excel import."""
from __future__ import annotations

from pathlib import Path
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status as http_status
from sqlalchemy.orm import Session

from .. import config
from ..auth import get_current_user
from ..database import get_db
from ..models import BboReport, Module, SocialRecord, User
from ..schemas import (
    BulkUpsertIn,
    BulkUpsertOut,
    ExcelImportOut,
)
from ..services.excel_import import import_employees_from_upload
from ..services.openrouter_vision import analyze_with_openrouter, is_valid_bbo_image

router = APIRouter(tags=["social"])


def _get_or_create_module(db: Session, module_id: str) -> Module:
    module = db.query(Module).filter(Module.module_id == module_id).first()
    if module is None:
        module = Module(
            module_id=module_id,
            name=module_id,
            short_name=module_id,
            pillar="social",
        )
        db.add(module)
        db.flush()
    return module


@router.get("/all", response_model=dict[str, list[dict[str, Any]]])
def get_all_modules(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    rows = db.query(SocialRecord).order_by(SocialRecord.created_at.asc()).all()
    grouped: dict[str, list[dict[str, Any]]] = {}
    for row in rows:
        grouped.setdefault(row.module_id, []).append(row.to_dict())
    return grouped


@router.get("/{module_id}", response_model=list[dict[str, Any]])
def get_module_records(
    module_id: str,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    _get_or_create_module(db, module_id)
    rows = (
        db.query(SocialRecord)
        .filter(SocialRecord.module_id == module_id)
        .order_by(SocialRecord.created_at.asc())
        .all()
    )
    return [r.to_dict() for r in rows]


@router.post("/{module_id}", response_model=dict[str, Any], status_code=http_status.HTTP_201_CREATED)
def create_record(
    module_id: str,
    payload: dict[str, Any],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _get_or_create_module(db, module_id)
    import uuid as _uuid
    from datetime import datetime, timezone

    if not payload.get("id"):
        payload["id"] = str(_uuid.uuid4())
    if not payload.get("createdAt"):
        payload["createdAt"] = datetime.now(timezone.utc).isoformat()

    row = SocialRecord(module_id=module_id, record_data=payload, uploader_id=current_user.id)
    db.add(row)
    db.flush()
    db.commit()
    return row.to_dict()


@router.put("/{module_id}/{record_id}", response_model=dict[str, Any])
def update_record(
    module_id: str,
    record_id: str,
    payload: dict[str, Any],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    target = None
    for r in db.query(SocialRecord).filter(SocialRecord.module_id == module_id).all():
        if r.record_data.get("id") == record_id:
            target = r
            break
    if target is None:
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="Record not found")

    payload["id"] = record_id
    target.record_data = payload
    db.flush()
    db.commit()
    return target.to_dict()


@router.delete("/{module_id}/{record_id}", status_code=http_status.HTTP_200_OK)
def delete_record(
    module_id: str,
    record_id: str,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    target = None
    for r in db.query(SocialRecord).filter(SocialRecord.module_id == module_id).all():
        if r.record_data.get("id") == record_id:
            target = r
            break
    if target is None:
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="Record not found")
    db.delete(target)
    db.commit()
    return {"message": f"Record {record_id} deleted from module {module_id}."}


@router.post("/{module_id}/bulk", response_model=BulkUpsertOut)
def bulk_upsert(
    module_id: str,
    payload: BulkUpsertIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _get_or_create_module(db, module_id)
    from datetime import datetime, timezone
    now_iso = datetime.now(timezone.utc).isoformat()

    existing_rows = db.query(SocialRecord).filter(SocialRecord.module_id == module_id).all()
    existing_by_id: dict[str, SocialRecord] = {}
    for r in existing_rows:
        rid = r.record_data.get("id")
        if rid:
            existing_by_id[str(rid)] = r

    upserted = 0
    imported = 0
    for rec in payload.records:
        rid = str(rec.get("id") or "")
        rec.setdefault("createdAt", now_iso)
        if rid and rid in existing_by_id:
            existing_by_id[rid].record_data = {**existing_by_id[rid].record_data, **rec}
            upserted += 1
        else:
            if not rid:
                rec["id"] = str(__import__("uuid").uuid4())
            row = SocialRecord(module_id=module_id, record_data=rec, uploader_id=current_user.id)
            db.add(row)
            imported += 1
    db.commit()
    return BulkUpsertOut(
        imported=imported,
        upserted=upserted,
        message=f"Bulk upsert complete: {imported} inserted, {upserted} updated.",
    )


@router.get("/employee", response_model=list[dict[str, Any]])
def search_employees(
    subModuleCode: str = Query(default="EMP.D"),
    search: str = Query(default=""),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    rows = (
        db.query(SocialRecord)
        .filter(SocialRecord.module_id == "employeeDetails")
        .all()
    )
    results: list[dict[str, Any]] = []
    q = (search or "").strip().lower()
    for r in rows:
        data = r.record_data or {}
        if subModuleCode and data.get("subModuleCode") and str(data.get("subModuleCode")) != subModuleCode:
            continue
        if q:
            haystack = " ".join(str(v) for v in data.values() if v is not None).lower()
            if q not in haystack:
                continue
        results.append(data)
    return results


@router.post("/employee/import-excel", response_model=ExcelImportOut)
async def import_employees_excel(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await import_employees_from_upload(file, module_id="employeeDetails")
    return ExcelImportOut(**result)


@router.post("/safety/analyze-bbo-image")
async def social_analyze_bbo_image_alias(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, Any]:
    """Frontend-compatible alias for POST /api/bbo/analyze-image.

    The UI calls /api/social/safety/analyze-bbo-image directly; this route
    delegates to the same OpenRouter vision analysis + report persistence.
    """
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

    safe_name = f"{uuid4().hex}{Path(file.filename).suffix or '.jpg'}"
    dest = config.UPLOAD_DIR / safe_name
    dest.write_bytes(content)
    image_url = f"/uploads/{safe_name}"

    report_id = f"BBO-{uuid4().hex[:12].upper()}"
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

    return {
        "observationType": analysis["observationType"],
        "behaviorCategory": analysis["behaviorCategory"],
        "observationDescription": analysis["observationDescription"],
        "immediateAction": analysis["immediateAction"],
        "followUpRequired": analysis["followUpRequired"],
        "confidence": analysis["confidence"],
        "riskLevel": analysis["riskLevel"],
        "riskScore": analysis["riskScore"],
        "analysisSummary": analysis["analysisSummary"],
        "analysisEngine": analysis["analysisEngine"],
        "detectedFeatures": analysis["detectedFeatures"],
        "categoryScores": analysis["categoryScores"],
        "visualMetrics": analysis["visualMetrics"],
        "previewUrl": image_url,
    }
