from __future__ import annotations

from typing import Any


def calculate_bmi(weight: float, height: float) -> float:
    height_m = height / 100
    return round(weight / (height_m**2), 2)


def _coerce_int(value: Any, default: int) -> int:
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return default


def _coerce_float(value: Any, default: float) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _clamp(value: int, low: int, high: int) -> int:
    return max(low, min(high, value))


def normalize_ai_plan(plan: dict, training_days: int) -> dict:
    """Normalize LLM output to a stable payload for serializers and /api/plans/."""
    if not isinstance(plan, dict):
        plan = {}

    days_raw = plan.get("workoutDays") or plan.get("workout_days") or []
    normalized_days = []

    for idx, day in enumerate(days_raw):
        if not isinstance(day, dict):
            continue
        day_name = (day.get("name") or "").strip() or f"Day {idx + 1}"
        exercises = []
        for ex in day.get("exercises") or []:
            if not isinstance(ex, dict):
                continue
            name = (ex.get("name") or "").strip()
            if not name:
                continue
            sets = _clamp(_coerce_int(ex.get("sets"), 3), 1, 6)
            reps = _clamp(_coerce_int(ex.get("reps"), 10), 1, 30)
            weight = _coerce_float(ex.get("weight"), 0.0)
            rest_seconds = _clamp(
                _coerce_int(ex.get("rest_seconds") or ex.get("restSeconds"), 90),
                30,
                300,
            )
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
                    "rest_seconds": rest_seconds,
                    "sets_range": sets_range,
                    "reps_range": reps_range,
                }
            )
        if exercises:
            normalized_days.append({"name": day_name, "exercises": exercises})

    duration_days = _coerce_int(plan.get("duration_days"), training_days)
    if duration_days != training_days:
        duration_days = training_days

    notes_raw = plan.get("notes") or []
    notes = [
        str(n).strip()
        for n in (notes_raw if isinstance(notes_raw, list) else [])
        if str(n).strip()
    ]

    return {
        "name": (plan.get("name") or "AI Workout Plan").strip(),
        "title": (plan.get("title") or "").strip(),
        "duration_days": duration_days,
        "workoutDays": normalized_days,
        "notes": notes,
    }


def validate_plan_structure(plan: dict, training_days: int) -> list[str]:
    errors: list[str] = []
    days = plan.get("workoutDays") or []
    if len(days) != training_days:
        errors.append(
            f"workoutDays length ({len(days)}) must equal training_days ({training_days})."
        )
    if plan.get("duration_days") != training_days:
        errors.append("duration_days must equal training_days.")
    if not days:
        errors.append("At least one workout day with exercises is required.")
    for day in days:
        if not day.get("exercises"):
            errors.append(f"Day '{day.get('name', '?')}' has no exercises.")
    return errors
