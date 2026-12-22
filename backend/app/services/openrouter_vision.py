"""OpenRouter Vision AI service for BBO image analysis and risk prediction."""
from __future__ import annotations

import base64
import io
import json
import logging
from typing import Any

import httpx
from PIL import Image
from pydantic import ValidationError

from .. import config

logger = logging.getLogger("sustain360.openrouter")

VALID_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
VALID_MIME_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB

SYSTEM_PROMPT = """You are an expert HSE (Health, Safety, Environment) Vision AI assistant specialized in Behavior Based Observation (BBO) analysis.

Analyze the uploaded workplace safety image and return a JSON object with these exact fields:

- "observationType": "Safe Act" | "At-Risk Behavior" | "Unsafe Condition" | "Near Miss"
- "behaviorCategory": "PPE Usage" | "Housekeeping" | "Material Handling" | "Electrical Safety" | "Working at Height" | "Tool & Equipment Use" | "Fire & Emergency Preparedness" | "Chemical & Hazardous Material" | "Ergonomics & Manual Handling"
- "observationDescription": Detailed description of what is observed in the image
- "immediateAction": Recommended immediate corrective action
- "followUpRequired": "Yes" | "No"
- "confidence": integer 0-100 (your confidence in this analysis)
- "riskLevel": "Low" | "Medium" | "High" | "Critical"
- "riskScore": integer 0-100 (overall risk score)
- "analysisSummary": One-paragraph summary of findings
- "detectedFeatures": array of strings listing specific visual evidence (helmet, gloves, vest, shoes, hazards, etc.)
- "categoryScores": array of {category, score} objects for each relevant safety category

PPE Detection: Specifically look for and report on:
- Hard hat / helmet
- Safety gloves
- Safety shoes / boots
- High-visibility safety vest
- Safety goggles / eye protection
- Hearing protection
- Harness / fall protection

Hazard Detection: Identify visible workplace hazards such as:
- Spills, wet floors, trip hazards
- Exposed wiring, electrical hazards
- Blocked exits, obstructed aisles
- Missing machine guards
- Unsafe material stacking
- Poor lighting, blocked fire extinguishers

Return ONLY valid JSON. Do not include markdown code blocks. If evidence is unclear for any field, use "UNKNOWN" for strings, 0 for numbers, and empty arrays for lists."""


def is_valid_bbo_image(filename: str, content_type: str | None, size: int) -> tuple[bool, str | None]:
    """Validate uploaded image file. Returns (is_valid, error_message)."""
    if not filename:
        return False, "No filename provided"

    # Check extension
    ext = ""
    if "." in filename:
        ext = filename[filename.rindex("."):].lower()
    if ext not in VALID_EXTENSIONS:
        return False, f"Unsupported file extension '{ext}'. Allowed: {', '.join(sorted(VALID_EXTENSIONS))}"

    # Check MIME type
    if content_type and content_type.lower() not in VALID_MIME_TYPES:
        return False, f"Unsupported MIME type '{content_type}'. Allowed: {', '.join(sorted(VALID_MIME_TYPES))}"

    # Check size
    if size > MAX_IMAGE_BYTES:
        return False, f"File too large. Maximum size is {MAX_IMAGE_BYTES // (1024 * 1024)} MB."

    if size == 0:
        return False, "Empty file."

    return True, None


def image_to_base64_data_url(image_bytes: bytes, content_type: str) -> str:
    """Convert image bytes to a base64 data URL, optionally resizing for efficiency."""
    try:
        img = Image.open(io.BytesIO(image_bytes))
        # Convert to RGB if necessary (e.g., PNG with alpha, WebP)
        if img.mode in ("RGBA", "P", "LA"):
            img = img.convert("RGB")

        # Resize if too large to keep payload reasonable while preserving detail
        max_dim = 1600
        if max(img.width, img.height) > max_dim:
            img.thumbnail((max_dim, max_dim), Image.LANCZOS)

        buffer = io.BytesIO()
        img.save(buffer, format="JPEG", quality=85)
        buffer.seek(0)
        b64 = base64.b64encode(buffer.read()).decode("utf-8")
        return f"data:image/jpeg;base64,{b64}"
    except Exception as exc:  # noqa: BLE001
        logger.warning("Image re-encoding failed, using raw bytes: %s", exc)
        b64 = base64.b64encode(image_bytes).decode("utf-8")
        return f"data:{content_type};base64,{b64}"


async def analyze_with_openrouter(
    image_bytes: bytes,
    content_type: str,
) -> dict[str, Any]:
    """Send image to OpenRouter Vision API and return parsed analysis."""
    api_key = config.OPENROUTER_API_KEY
    if not api_key or api_key.startswith("sk-or-v1-YOUR"):
        raise RuntimeError("OpenRouter API key is not configured. Set OPENROUTER_API_KEY in .env.")

    data_url = image_to_base64_data_url(image_bytes, content_type)

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://sustain360.local",
        "X-Title": "SUSTAIN 360 ESG Social BBO",
    }

    payload: dict[str, Any] = {
        "model": config.OPENROUTER_MODEL,
        "messages": [
            {
                "role": "system",
                "content": SYSTEM_PROMPT,
            },
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "Analyze this workplace safety image for BBO observation and risk prediction. Return only JSON."},
                    {"type": "image_url", "image_url": {"url": data_url}},
                ],
            },
        ],
        "temperature": 0.3,
        "max_tokens": 1500,
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        try:
            resp = await client.post(
                f"{config.OPENROUTER_BASE_URL.rstrip('/')}/chat/completions",
                headers=headers,
                json=payload,
            )
        except httpx.ConnectError as exc:
            raise RuntimeError(f"Cannot connect to OpenRouter API: {exc}") from exc
        except httpx.TimeoutException as exc:
            raise RuntimeError(f"OpenRouter API request timed out: {exc}") from exc

    if resp.status_code == 401:
        raise RuntimeError("OpenRouter API key is invalid or unauthorized.")
    if resp.status_code == 402:
        raise RuntimeError("OpenRouter API credits exhausted or payment required.")
    if resp.status_code == 429:
        raise RuntimeError("OpenRouter API rate limit exceeded. Please try again later.")
    if resp.status_code >= 400:
        detail = resp.text[:500]
        raise RuntimeError(f"OpenRouter API error ({resp.status_code}): {detail}")

    try:
        data = resp.json()
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"OpenRouter returned invalid JSON: {exc}") from exc

    # Extract the assistant message content
    choices = data.get("choices", [])
    if not choices:
        raise RuntimeError("OpenRouter returned no response choices.")

    content = choices[0].get("message", {}).get("content", "")
    if not content:
        raise RuntimeError("OpenRouter returned empty response content.")

    # Strip markdown code fences if present
    content = content.strip()
    if content.startswith("```json"):
        content = content[7:]
    if content.startswith("```"):
        content = content[3:]
    if content.endswith("```"):
        content = content[:-3]
    content = content.strip()

    try:
        result = json.loads(content)
    except json.JSONDecodeError as exc:
        logger.error("OpenRouter response was not valid JSON: %s", content[:1000])
        raise RuntimeError(f"OpenRouter response was not valid JSON: {exc}") from exc

    # Normalize and validate key fields
    normalized: dict[str, Any] = {}

    obs_type = str(result.get("observationType", "UNKNOWN")).strip()
    normalized["observationType"] = obs_type if obs_type else "UNKNOWN"

    behavior_cat = str(result.get("behaviorCategory", "UNKNOWN")).strip()
    normalized["behaviorCategory"] = behavior_cat if behavior_cat else "UNKNOWN"

    normalized["observationDescription"] = str(result.get("observationDescription", ""))
    normalized["immediateAction"] = str(result.get("immediateAction", ""))
    normalized["followUpRequired"] = str(result.get("followUpRequired", "No")).strip()

    try:
        normalized["confidence"] = int(result.get("confidence", 0))
    except (ValueError, TypeError):
        normalized["confidence"] = 0
    normalized["confidence"] = max(0, min(100, normalized["confidence"]))

    risk_level = str(result.get("riskLevel", "Low")).strip()
    # Map to frontend-compatible values; treat Critical as High for UI compatibility
    if risk_level.lower() == "critical":
        risk_level = "High"
    normalized["riskLevel"] = risk_level if risk_level else "Low"

    try:
        normalized["riskScore"] = int(result.get("riskScore", 0))
    except (ValueError, TypeError):
        normalized["riskScore"] = 0
    normalized["riskScore"] = max(0, min(100, normalized["riskScore"]))

    normalized["analysisSummary"] = str(result.get("analysisSummary", ""))
    normalized["analysisEngine"] = "Backend Vision AI (OpenRouter)"
    normalized["detectedFeatures"] = result.get("detectedFeatures", []) or []
    normalized["categoryScores"] = result.get("categoryScores", []) or []
    normalized["visualMetrics"] = result.get("visualMetrics")

    return normalized
