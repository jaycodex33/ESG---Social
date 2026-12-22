"""Excel (.xlsx / .csv) import service for employee records."""
from __future__ import annotations

import csv
import io
import uuid
from datetime import datetime, timezone
from typing import Any

import openpyxl
from fastapi import UploadFile
from sqlalchemy.orm import Session

from ..database import SessionLocal
from ..models import SocialRecord


def _clean_header(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()


def _row_to_record(row_values: list[Any], headers: list[str], now_iso: str) -> dict[str, Any]:
    record: dict[str, Any] = {}
    for idx, header in enumerate(headers):
        if not header:
            continue
        val = row_values[idx] if idx < len(row_values) else None
        if val is None:
            continue
        # Convert datetime/date to ISO strings
        if isinstance(val, datetime):
            record[header] = val.isoformat()
        else:
            record[header] = val
    record.setdefault("id", str(uuid.uuid4()))
    record.setdefault("createdAt", now_iso)
    record.setdefault("entryTime", "")
    return record


async def import_employees_from_upload(file: UploadFile, module_id: str = "employeeDetails") -> dict[str, Any]:
    """Parse an uploaded Excel/CSV file and bulk-insert rows as social_records.

    Returns a dict matching the frontend ExcelImportOut shape:
    {status, imported_count, records, message}
    """
    filename = file.filename or "upload"
    content = await file.read()

    now_iso = datetime.now(timezone.utc).isoformat()
    records: list[dict[str, Any]] = []

    lower = filename.lower()
    if lower.endswith(".csv"):
        text = content.decode("utf-8-sig", errors="replace")
        reader = csv.reader(io.StringIO(text))
        rows = list(reader)
        if not rows:
            return {
                "status": "error",
                "imported_count": 0,
                "records": [],
                "message": "CSV file is empty.",
            }
        headers = [_clean_header(h) for h in rows[0]]
        for row in rows[1:]:
            if not any(str(c).strip() for c in row):
                continue
            records.append(_row_to_record(row, headers, now_iso))
    elif lower.endswith((".xlsx", ".xls")):
        workbook = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
        sheet = workbook.active
        rows = list(sheet.iter_rows(values_only=True))
        if not rows:
            return {
                "status": "error",
                "imported_count": 0,
                "records": [],
                "message": "Excel file is empty.",
            }
        headers = [_clean_header(h) for h in rows[0]]
        for row in rows[1:]:
            if not any(c is not None and str(c).strip() for c in row):
                continue
            records.append(_row_to_record(list(row), headers, now_iso))
    else:
        return {
            "status": "error",
            "imported_count": 0,
            "records": [],
            "message": f"Unsupported file type for '{filename}'. Use .xlsx or .csv.",
        }

    if not records:
        return {
            "status": "error",
            "imported_count": 0,
            "records": [],
            "message": "No data rows found in the file.",
        }

    # Persist to DB
    db: Session = SessionLocal()
    inserted: list[dict[str, Any]] = []
    try:
        for rec in records:
            row = SocialRecord(
                module_id=module_id,
                record_data=rec,
            )
            db.add(row)
            db.flush()
            inserted.append(row.to_dict())
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

    return {
        "status": "success",
        "imported_count": len(inserted),
        "records": inserted,
        "message": f"Imported {len(inserted)} employee record(s) from '{filename}'.",
    }
