import json
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

from django.conf import settings
from django.contrib.auth.models import User
from django.utils import timezone

from workouts.models import (
    Exercise,
    ExerciseRecord,
    SetRecord,
    WorkoutDay,
    WorkoutPlan,
    WorkoutSession,
)
from workouts.services.paths import resolve_project_file_path


def parse_date(s):
    if not s:
        return timezone.now().date()
    if isinstance(s, datetime):
        return s.date() if hasattr(s, "date") else s
    try:
        dt = datetime.fromisoformat(str(s).replace("Z", "+00:00"))
        return dt.date()
    except (ValueError, TypeError):
        return timezone.now().date()


def parse_datetime(s):
    if not s:
        return timezone.now()
    if isinstance(s, datetime):
        return s
    try:
        dt = datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except (ValueError, TypeError):
        return timezone.now()
    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, timezone.UTC)
    return dt


def resolve_backup_path(path_str: str) -> Path:
    """Resolve and validate a backup file path on the server."""
    return resolve_project_file_path(path_str)


@dataclass
class ImportResult:
    plans_count: int
    sessions_count: int
    user_email: str
    username: str
    user_created: bool = False
    warnings: list[str] = field(default_factory=list)


def import_backup_from_file(path: str | Path, email: str) -> ImportResult:
    """
    Import backup JSON (plans + sessions) for the given user email.
    Creates the user if they do not exist.
    """
    if isinstance(path, str):
        resolved_path = resolve_backup_path(path)
    else:
        resolved_path = path

    email = email.strip()
    if not email:
        raise ValueError("Email is required.")

    with open(resolved_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    plans_data = data.get("plans") or []
    sessions_data = data.get("sessions") or []
    warnings: list[str] = []

    user = User.objects.filter(email=email).first()
    user_created = False
    if not user:
        username = email.split("@")[0].replace(".", "_") or "user"
        if User.objects.filter(username=username).exists():
            base = username
            counter = 1
            while User.objects.filter(username=f"{base}{counter}").exists():
                counter += 1
            username = f"{base}{counter}"
        user = User.objects.create_user(
            username=username,
            email=email,
            password=None,
        )
        user_created = True
        warnings.append(
            f"Created user {user.username} ({email}). Set a password before signing in."
        )

    plan_by_backup_id = {}
    day_by_plan_and_backup_id = {}

    for plan_data in plans_data:
        backup_plan_id = plan_data.get("id") or ""
        name = plan_data.get("name") or "Imported Plan"
        title = plan_data.get("title") or ""
        duration_days = plan_data.get("durationDays") or None
        created_at = plan_data.get("createdAt")
        if created_at:
            try:
                created_dt = parse_datetime(created_at)
            except Exception:
                created_dt = timezone.now()
        else:
            created_dt = timezone.now()

        plan = WorkoutPlan.objects.create(
            user=user,
            name=name,
            title=title or None,
            duration_days=duration_days,
            created_at=created_dt,
        )
        plan_by_backup_id[backup_plan_id] = plan
        workout_days = plan_data.get("workoutDays") or []
        for day_order, day_data in enumerate(workout_days):
            backup_day_id = day_data.get("id") or ""
            day_name = day_data.get("name") or f"Day {day_order + 1}"
            workout_day = WorkoutDay.objects.create(
                plan=plan,
                name=day_name,
                order=day_order,
            )
            key = (plan.id, backup_day_id)
            day_by_plan_and_backup_id[key] = workout_day
            for ex_order, ex in enumerate(day_data.get("exercises") or []):
                Exercise.objects.create(
                    workout_day=workout_day,
                    name=ex.get("name") or "Exercise",
                    sets=ex.get("sets", 1),
                    reps=ex.get("reps", 1),
                    weight=float(ex.get("weight") or 0),
                    order=ex_order,
                )

    plan_by_name = {p.name: p for p in plan_by_backup_id.values()}
    if not plan_by_backup_id:
        warnings.append(
            "No plans in backup. Created a placeholder plan for sessions."
        )
        plan = WorkoutPlan.objects.create(
            user=user,
            name="Imported Plan",
            title="",
            duration_days=None,
        )
        plan_by_backup_id[""] = plan
        plan_by_name["Imported Plan"] = plan
    first_plan = next(iter(plan_by_backup_id.values()))

    created_sessions = 0
    for session_data in sessions_data:
        backup_plan_id = session_data.get("planId") or ""
        plan_name_from_session = session_data.get("planName") or ""
        plan = (
            plan_by_backup_id.get(backup_plan_id)
            or plan_by_name.get(plan_name_from_session)
            or first_plan
        )
        backup_day_id = session_data.get("workoutDayId") or ""
        workout_day = day_by_plan_and_backup_id.get((plan.id, backup_day_id))
        plan_name = session_data.get("planName") or plan.name
        workout_day_name = session_data.get("workoutDayName") or (
            workout_day.name if workout_day else ""
        )

        start_time = parse_datetime(session_data.get("startTime"))
        end_time_raw = session_data.get("endTime")
        end_time = parse_datetime(end_time_raw) if end_time_raw else None
        date = parse_date(session_data.get("date") or session_data.get("startTime"))
        score = session_data.get("score")
        notes = session_data.get("notes")

        session = WorkoutSession.objects.create(
            user=user,
            plan=plan,
            plan_name=plan_name,
            workout_day=workout_day,
            workout_day_name=workout_day_name or None,
            start_time=start_time,
            end_time=end_time,
            date=date,
            score=score,
            notes=notes,
        )
        for ex_order, ex in enumerate(session_data.get("exercises") or []):
            ex_name = ex.get("exerciseName") or ex.get("exercise_name") or "Exercise"
            ex_record = ExerciseRecord.objects.create(
                session=session,
                exercise_name=ex_name,
                target_sets=ex.get("targetSets"),
                target_reps=ex.get("targetReps"),
                target_weight=ex.get("targetWeight"),
                order=ex_order,
            )
            for set_order, set_data in enumerate(ex.get("sets") or []):
                SetRecord.objects.create(
                    exercise_record=ex_record,
                    reps=int(set_data.get("reps") or 0),
                    weight=float(set_data.get("weight") or 0),
                    completed=bool(set_data.get("completed", False)),
                    order=set_order,
                )
        created_sessions += 1

    return ImportResult(
        plans_count=len(plans_data),
        sessions_count=created_sessions,
        user_email=email,
        username=user.username,
        user_created=user_created,
        warnings=warnings,
    )
