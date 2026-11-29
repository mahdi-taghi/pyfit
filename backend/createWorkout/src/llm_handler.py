from __future__ import annotations

import json
import re
from typing import Any

from openai import APIConnectionError, APITimeoutError, OpenAI, RateLimitError

from ..exceptions import WorkoutAIConfigError, WorkoutAIJSONError, WorkoutAIProviderError

from .workout_prompt import SYSTEM_PROMPT, build_user_prompt


def _strip_json_fences(text: str) -> str:
    cleaned = (text or "").strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def _parse_json_content(raw: str) -> dict:
    cleaned = _strip_json_fences(raw)
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise WorkoutAIJSONError("AI returned invalid JSON.") from exc
    if not isinstance(parsed, dict):
        raise WorkoutAIJSONError("AI JSON root must be an object.")
    return parsed


def _get_client(api_key: str, base_url: str) -> OpenAI:
    if not api_key or not api_key.strip():
        raise WorkoutAIConfigError(
            "AI is not configured. Set METIS_API_KEY or OPENAI_API_KEY in .env."
        )
    if not base_url or not base_url.strip():
        raise WorkoutAIConfigError(
            "AI base URL is not configured. Set METIS_OPENAI_BASE_URL or OPENAI_BASE_URL."
        )
    return OpenAI(api_key=api_key.strip(), base_url=base_url.rstrip("/"))


def generate_workout_plan(
    user_data: dict,
    *,
    api_key: str,
    base_url: str,
    model: str = "gpt-4o-mini",
    temperature: float = 0.4,
    max_tokens: int = 4000,
    timeout: float = 120.0,
) -> dict:
    """
    Call the LLM and return parsed workout plan JSON (dict).
    Raises WorkoutAIConfigError, WorkoutAIProviderError, or WorkoutAIJSONError.
    """
    client = _get_client(api_key, base_url)
    messages: list[dict[str, str]] = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": build_user_prompt(user_data)},
    ]

    def _call() -> str:
        try:
            response = client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                timeout=timeout,
                response_format={"type": "json_object"},
            )
        except TypeError:
            response = client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                timeout=timeout,
            )
        except RateLimitError as exc:
            raise WorkoutAIProviderError(
                "AI provider rate limit exceeded. Please try again later."
            ) from exc
        except APITimeoutError as exc:
            raise WorkoutAIProviderError(
                "AI request timed out. Please try again."
            ) from exc
        except APIConnectionError as exc:
            raise WorkoutAIProviderError(
                "Could not reach AI provider. Check your network and API settings."
            ) from exc
        except Exception as exc:
            message = str(exc).lower()
            if "quota" in message or "insufficient" in message:
                raise WorkoutAIProviderError(
                    "AI provider quota exceeded."
                ) from exc
            raise WorkoutAIProviderError(f"AI provider error: {exc}") from exc

        content = response.choices[0].message.content
        if not content:
            raise WorkoutAIProviderError("AI returned an empty response.")
        return content

    raw = _call()
    try:
        return _parse_json_content(raw)
    except WorkoutAIJSONError:
        messages.append({"role": "assistant", "content": raw})
        messages.append(
            {
                "role": "user",
                "content": (
                    "Your previous response was not valid JSON. "
                    "Return ONLY the JSON object matching the schema. No markdown."
                ),
            }
        )
        return _parse_json_content(_call())
