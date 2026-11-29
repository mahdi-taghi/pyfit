import base64
import json
import os
import tempfile
from pathlib import Path

from django.conf import settings
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ..ai_quota import AIQuotaExceeded, ai_quota_error_response, consume_user_ai_quota

OCR_ALLOWED_MIME = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "application/pdf",
}

OCR_MIME_SUFFIX = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "application/pdf": ".pdf",
}


def _coerce_int(value, default: int) -> int:
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return default


def _coerce_float(value, default: float) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _normalize_ocr_plan(data: dict) -> dict:
    if not isinstance(data, dict):
        data = {}
    if "workoutDays" not in data and "workout_days" in data:
        data["workoutDays"] = data.pop("workout_days")

    days_raw = data.get("workoutDays") or []
    normalized_days = []
    for day in days_raw:
        if not isinstance(day, dict):
            continue
        day_name = (day.get("name") or "").strip() or f"Day {len(normalized_days) + 1}"
        exercises = []
        for ex in day.get("exercises", []) or []:
            if not isinstance(ex, dict):
                continue
            name = (ex.get("name") or "").strip()
            if not name:
                continue
            sets = _coerce_int(ex.get("sets"), 3)
            reps = _coerce_int(ex.get("reps"), 10)
            weight = _coerce_float(ex.get("weight"), 0.0)
            sets_range = (ex.get("sets_range") or ex.get("setsRange") or "").strip()
            reps_range = (ex.get("reps_range") or ex.get("repsRange") or "").strip()
            if not sets_range:
                sets_range = str(sets)
            if not reps_range:
                reps_range = str(reps)
            exercises.append(
                {
                    "name": name,
                    "sets": sets,
                    "reps": reps,
                    "weight": weight,
                    "sets_range": sets_range,
                    "reps_range": reps_range,
                }
            )
        normalized_days.append({"name": day_name, "exercises": exercises})

    duration_days = _coerce_int(
        data.get("duration_days"),
        len(normalized_days) if normalized_days else 1,
    )
    return {
        "name": (data.get("name") or "Imported Plan").strip(),
        "title": (data.get("title") or "").strip(),
        "duration_days": duration_days,
        "workoutDays": normalized_days,
    }


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def ocr_plan_view(request):
    """Upload a PDF or image of a workout plan; Agent-OCR extracts plan JSON."""
    api_key = getattr(settings, "VISION_AGENT_API_KEY", None) or ""
    if not api_key.strip():
        return Response(
            {"error": "OCR is not configured. Set VISION_AGENT_API_KEY in .env."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    file_obj = request.FILES.get("file")
    if not file_obj:
        return Response(
            {"error": 'No file uploaded. Send a file with key "file".'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    content_type = (file_obj.content_type or "").split(";")[0].strip().lower()
    if content_type not in OCR_ALLOWED_MIME:
        return Response(
            {
                "error": f"File type not allowed. Use image (JPEG, PNG, WebP, GIF) or PDF. Got: {content_type}"
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    file_bytes = file_obj.read()
    if not file_bytes:
        return Response({"error": "File is empty."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        consume_user_ai_quota(request.user, "ocr_landingai")
    except AIQuotaExceeded as exc:
        return Response(
            ai_quota_error_response(exc.state),
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )

    suffix = OCR_MIME_SUFFIX.get(content_type, "") or Path(file_obj.name or "").suffix
    tmp_path = None
    markdown_path = None

    try:
        from landingai_ade import LandingAIADE
        from landingai_ade.lib import pydantic_to_json_schema
        from pydantic import BaseModel
    except ImportError:
        return Response(
            {"error": "OCR dependency missing. Install: pip install landingai-ade"},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp_file:
            tmp_file.write(file_bytes)
            tmp_path = Path(tmp_file.name)

        os.environ["VISION_AGENT_API_KEY"] = api_key
        client = LandingAIADE()
        parse_result = client.parse(
            document=tmp_path,
            model=getattr(settings, "VISION_AGENT_MODEL", "dpt-2-latest"),
        )
        markdown = (getattr(parse_result, "markdown", "") or "").strip()
        if not markdown:
            return Response(
                {"error": "OCR returned no content. Try a clearer image or PDF."},
                status=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        with tempfile.NamedTemporaryFile(delete=False, suffix=".md") as tmp_md:
            tmp_md.write(markdown.encode("utf-8"))
            markdown_path = Path(tmp_md.name)

        from typing import Optional, List

        class ExerciseSchema(BaseModel):
            name: str
            sets: Optional[int] = None
            reps: Optional[int] = None
            weight: Optional[float] = None
            sets_range: Optional[str] = None
            reps_range: Optional[str] = None

        class DaySchema(BaseModel):
            name: str
            exercises: Optional[List[ExerciseSchema]] = None

        class PlanSchema(BaseModel):
            name: str
            title: Optional[str] = None
            duration_days: Optional[int] = None
            workoutDays: Optional[List[DaySchema]] = None

        schema = pydantic_to_json_schema(PlanSchema)
        extract_result = client.extract(
            schema=schema,
            markdown=markdown_path,
            model=getattr(settings, "VISION_AGENT_EXTRACT_MODEL", "extract-latest"),
        )
        extraction = getattr(extract_result, "extraction", None) or {}
        normalized = _normalize_ocr_plan(extraction)
        return Response(normalized)
    except Exception as e:
        return Response(
            {"error": f"OCR failed: {e!s}"}, status=status.HTTP_502_BAD_GATEWAY
        )
    finally:
        for path in (tmp_path, markdown_path):
            if not path:
                continue
            try:
                path.unlink()
            except Exception:
                pass


# Admin API Views
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def ocr_plan_llm_view(request):
    """Upload an image; use LLM vision API to extract workout plan JSON."""
    api_key = getattr(settings, "AI_API_KEY", None) or ""
    base_url = getattr(settings, "AI_OPENAI_BASE_URL", None) or ""

    if not api_key.strip():
        return Response(
            {
                "error": "LLM OCR is not configured. Set METIS_API_KEY or OPENAI_API_KEY in .env."
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    file_obj = request.FILES.get("file")
    if not file_obj:
        return Response(
            {"error": 'No file uploaded. Send a file with key "file".'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    content_type = (file_obj.content_type or "").split(";")[0].strip().lower()
    allowed_image_types = {"image/jpeg", "image/png", "image/webp", "image/gif"}

    if content_type not in allowed_image_types:
        return Response(
            {
                "error": f"File type not allowed for LLM OCR. Use image (JPEG, PNG, WebP, GIF). Got: {content_type}"
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    file_bytes = file_obj.read()
    if not file_bytes:
        return Response({"error": "File is empty."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        consume_user_ai_quota(request.user, "ocr_llm")
    except AIQuotaExceeded as exc:
        return Response(
            ai_quota_error_response(exc.state),
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )

    try:
        import requests

        # Encode image to base64
        base64_image = base64.b64encode(file_bytes).decode("utf-8")

        # Determine image format
        image_format = content_type.split("/")[-1]
        if image_format == "jpeg":
            image_format = "jpg"

        # Prepare the prompt for LLM
        system_prompt = """You are a workout plan extraction assistant. Extract workout plan information from the provided image and return it as a structured JSON object.

The JSON should follow this structure:
{
  "name": "Plan name",
  "title": "Optional plan title or description",
  "duration_days": number of days in the plan,
  "workoutDays": [
    {
      "name": "Day name (e.g., 'Upper Body', 'Day 1')",
      "exercises": [
        {
          "name": "Exercise name",
          "sets": number of sets (integer),
          "reps": number of reps (integer),
          "weight": weight in kg (float, use 0 if not specified),
          "sets_range": "sets range as string (e.g., '3-4')",
          "reps_range": "reps range as string (e.g., '8-12')"
        }
      ]
    }
  ]
}

Extract all visible workout information. If sets/reps are given as ranges, put the lower value in sets/reps fields and the full range in sets_range/reps_range. Return ONLY the JSON object, no additional text."""

        user_prompt = (
            "Please extract the workout plan from this image and return it as JSON."
        )

        # Call LLM API
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }

        payload = {
            "model": getattr(settings, "AI_WORKOUT_MODEL", "gpt-4o-mini"),
            "messages": [
                {"role": "system", "content": system_prompt},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": user_prompt},
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:image/{image_format};base64,{base64_image}"
                            },
                        },
                    ],
                },
            ],
            "max_tokens": 4000,
            "temperature": 0.1,
        }

        response = requests.post(
            f"{base_url}/chat/completions", headers=headers, json=payload, timeout=60
        )

        if response.status_code != 200:
            return Response(
                {"error": f"LLM API error: {response.status_code} - {response.text}"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        result = response.json()
        content = (
            result.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
        )

        if not content:
            return Response(
                {"error": "LLM returned no content. Try a clearer image."},
                status=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        # Try to parse JSON from the response
        # Sometimes LLM wraps JSON in markdown code blocks
        if content.startswith("```"):
            # Remove markdown code block markers
            lines = content.split("\n")
            if lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            content = "\n".join(lines).strip()

        try:
            extraction = json.loads(content)
        except json.JSONDecodeError as e:
            return Response(
                {
                    "error": f"Failed to parse LLM response as JSON: {e!s}. Response: {content[:200]}"
                },
                status=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        normalized = _normalize_ocr_plan(extraction)
        return Response(normalized)

    except Exception as e:
        return Response(
            {"error": f"LLM OCR failed: {e!s}"}, status=status.HTTP_502_BAD_GATEWAY
        )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def text_plan_view(request):
    """Accept text input describing a workout plan; use LLM to extract structured JSON."""
    api_key = getattr(settings, "AI_API_KEY", None) or ""
    base_url = getattr(settings, "AI_OPENAI_BASE_URL", None) or ""

    if not api_key.strip():
        return Response(
            {
                "error": "Text plan extraction is not configured. Set METIS_API_KEY or OPENAI_API_KEY in .env."
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    text_input = request.data.get("text", "").strip()
    if not text_input:
        return Response(
            {"error": 'No text provided. Send text with key "text".'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        consume_user_ai_quota(request.user, "text_plan")
    except AIQuotaExceeded as exc:
        return Response(
            ai_quota_error_response(exc.state),
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )

    try:
        import requests

        # Prepare the prompt for LLM
        system_prompt = """You are a workout plan extraction assistant. Extract workout plan information from the provided text and return it as a structured JSON object.

The JSON should follow this structure:
{
  "name": "Plan name",
  "title": "Optional plan title or description",
  "duration_days": number of days in the plan,
  "workoutDays": [
    {
      "name": "Day name (e.g., 'Upper Body', 'Day 1')",
      "exercises": [
        {
          "name": "Exercise name",
          "sets": number of sets (integer),
          "reps": number of reps (integer),
          "weight": weight in kg (float, use 0 if not specified),
          "sets_range": "sets range as string (e.g., '3-4')",
          "reps_range": "reps range as string (e.g., '8-12')"
        }
      ]
    }
  ]
}

Extract all workout information from the text. If sets/reps are given as ranges, put the lower value in sets/reps fields and the full range in sets_range/reps_range. If the text doesn't specify a plan name, create a descriptive one. Return ONLY the JSON object, no additional text."""

        user_prompt = f"Please extract the workout plan from this text and return it as JSON:\n\n{text_input}"

        # Call LLM API
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }

        payload = {
            "model": getattr(settings, "AI_WORKOUT_MODEL", "gpt-4o-mini"),
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "max_tokens": 4000,
            "temperature": 0.1,
        }

        response = requests.post(
            f"{base_url}/chat/completions", headers=headers, json=payload, timeout=60
        )

        if response.status_code != 200:
            return Response(
                {"error": f"LLM API error: {response.status_code} - {response.text}"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        result = response.json()
        content = (
            result.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
        )

        if not content:
            return Response(
                {"error": "LLM returned no content."},
                status=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        # Try to parse JSON from the response
        # Sometimes LLM wraps JSON in markdown code blocks
        if content.startswith("```"):
            # Remove markdown code block markers
            lines = content.split("\n")
            if lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            content = "\n".join(lines).strip()

        try:
            extraction = json.loads(content)
        except json.JSONDecodeError as e:
            return Response(
                {
                    "error": f"Failed to parse LLM response as JSON: {e!s}. Response: {content[:200]}"
                },
                status=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        normalized = _normalize_ocr_plan(extraction)
        return Response(normalized)

    except Exception as e:
        return Response(
            {"error": f"Text plan extraction failed: {e!s}"},
            status=status.HTTP_502_BAD_GATEWAY,
        )
