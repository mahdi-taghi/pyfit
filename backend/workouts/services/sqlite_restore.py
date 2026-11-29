import sqlite3
import uuid
from dataclasses import dataclass, field
from pathlib import Path

from django.contrib.auth.models import User
from django.db import transaction
from django.utils import timezone

from workouts.models import (
    Exercise,
    ExerciseRecord,
    SetRecord,
    WorkoutDay,
    WorkoutPlan,
    WorkoutSession,
)
from workouts.services.backup_import import parse_datetime, resolve_backup_path


@dataclass
class SqliteUserSummary:
    email: str
    username: str
    plans_count: int
    sessions_count: int


@dataclass
class SqliteRestoreResult:
    plans_count: int
    sessions_count: int
    exercise_records_count: int
    set_records_count: int
    source_email: str
    target_email: str
    username: str
    warnings: list[str] = field(default_factory=list)


def _open_sqlite(path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    return conn


def _table_exists(conn: sqlite3.Connection, table_name: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",
        (table_name,),
    ).fetchone()
    return row is not None


def validate_sqlite_backup(path: Path) -> None:
    conn = _open_sqlite(path)
    try:
        required = [
            "auth_user",
            "workouts_workoutplan",
            "workouts_workoutday",
            "workouts_exercise",
            "workouts_workoutsession",
            "workouts_exerciserecord",
            "workouts_setrecord",
        ]
        missing = [table for table in required if not _table_exists(conn, table)]
        if missing:
            raise ValueError(
                "File is not a valid gymApp SQLite backup. Missing tables: "
                + ", ".join(missing)
            )
    finally:
        conn.close()


def get_sqlite_backup_summary(path: str | Path) -> list[SqliteUserSummary]:
    resolved = resolve_backup_path(path) if isinstance(path, str) else path
    validate_sqlite_backup(resolved)

    conn = _open_sqlite(resolved)
    try:
        rows = conn.execute(
            """
            SELECT
                u.email,
                u.username,
                (
                    SELECT COUNT(*)
                    FROM workouts_workoutplan wp
                    WHERE wp.user_id = u.id
                ) AS plans_count,
                (
                    SELECT COUNT(*)
                    FROM workouts_workoutsession ws
                    WHERE ws.user_id = u.id
                ) AS sessions_count
            FROM auth_user u
            ORDER BY u.email
            """
        ).fetchall()
        return [
            SqliteUserSummary(
                email=row["email"],
                username=row["username"],
                plans_count=row["plans_count"],
                sessions_count=row["sessions_count"],
            )
            for row in rows
            if row["plans_count"] or row["sessions_count"]
        ]
    finally:
        conn.close()


def _get_or_create_target_user(email: str) -> tuple[User, bool]:
    user = User.objects.filter(email=email).first()
    if user:
        return user, False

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
    return user, True


def _remap_id(old_id: str | None, mapping: dict[str, uuid.UUID]) -> uuid.UUID | None:
    if not old_id:
        return None
    if old_id not in mapping:
        mapping[old_id] = uuid.uuid4()
    return mapping[old_id]


@transaction.atomic
def import_from_sqlite(
    path: str | Path,
    source_email: str,
    target_email: str | None = None,
) -> SqliteRestoreResult:
    resolved = resolve_backup_path(path) if isinstance(path, str) else path
    validate_sqlite_backup(resolved)

    source_email = source_email.strip().lower()
    target_email = (target_email or source_email).strip().lower()
    if not source_email:
        raise ValueError("Source email is required.")
    if not target_email:
        raise ValueError("Target email is required.")

    conn = _open_sqlite(resolved)
    warnings: list[str] = []

    try:
        source_user = conn.execute(
            "SELECT id, email, username FROM auth_user WHERE lower(email)=?",
            (source_email,),
        ).fetchone()
        if not source_user:
            available = get_sqlite_backup_summary(resolved)
            if available:
                emails = ", ".join(item.email for item in available)
                raise ValueError(
                    f"User {source_email} not found in backup. "
                    f"Users with workout data: {emails}"
                )
            raise ValueError(f"User {source_email} not found in backup.")

        source_user_id = source_user["id"]
        target_user, user_created = _get_or_create_target_user(target_email)
        if user_created:
            warnings.append(
                f"Created user {target_user.username} ({target_email}). "
                "Set a password before signing in."
            )

        id_map: dict[str, uuid.UUID] = {}
        plans_count = 0
        sessions_count = 0
        exercise_records_count = 0
        set_records_count = 0

        plan_rows = conn.execute(
            """
            SELECT id, name, title, duration_days, created_at
            FROM workouts_workoutplan
            WHERE user_id=?
            ORDER BY created_at
            """,
            (source_user_id,),
        ).fetchall()

        for row in plan_rows:
            new_plan_id = _remap_id(row["id"], id_map)
            WorkoutPlan.objects.create(
                id=new_plan_id,
                user=target_user,
                name=row["name"],
                title=row["title"],
                duration_days=row["duration_days"],
                created_at=parse_datetime(row["created_at"]),
            )
            plans_count += 1

        day_rows = conn.execute(
            """
            SELECT wd.id, wd.plan_id, wd.name, wd."order"
            FROM workouts_workoutday wd
            JOIN workouts_workoutplan wp ON wp.id = wd.plan_id
            WHERE wp.user_id=?
            ORDER BY wd."order", wd.name
            """,
            (source_user_id,),
        ).fetchall()

        for row in day_rows:
            WorkoutDay.objects.create(
                id=_remap_id(row["id"], id_map),
                plan_id=_remap_id(row["plan_id"], id_map),
                name=row["name"],
                order=row["order"],
            )

        exercise_rows = conn.execute(
            """
            SELECT e.id, e.name, e.sets, e.reps, e.weight, e.rest_seconds,
                   e.sets_range, e.reps_range, e."order", e.workout_day_id, e.plan_id
            FROM workouts_exercise e
            LEFT JOIN workouts_workoutday wd ON wd.id = e.workout_day_id
            LEFT JOIN workouts_workoutplan wp_day ON wp_day.id = wd.plan_id
            LEFT JOIN workouts_workoutplan wp ON wp.id = e.plan_id
            WHERE COALESCE(wp_day.user_id, wp.user_id)=?
            ORDER BY e."order", e.name
            """,
            (source_user_id,),
        ).fetchall()

        for row in exercise_rows:
            Exercise.objects.create(
                id=_remap_id(row["id"], id_map),
                name=row["name"],
                sets=row["sets"],
                reps=row["reps"],
                weight=row["weight"],
                rest_seconds=row["rest_seconds"],
                sets_range=row["sets_range"],
                reps_range=row["reps_range"],
                order=row["order"],
                workout_day_id=_remap_id(row["workout_day_id"], id_map),
                plan_id=_remap_id(row["plan_id"], id_map),
            )

        session_rows = conn.execute(
            """
            SELECT id, plan_id, plan_name, workout_day_id, workout_day_name,
                   start_time, end_time, date, notes, score
            FROM workouts_workoutsession
            WHERE user_id=?
            ORDER BY start_time
            """,
            (source_user_id,),
        ).fetchall()

        for row in session_rows:
            WorkoutSession.objects.create(
                id=_remap_id(row["id"], id_map),
                user=target_user,
                plan_id=_remap_id(row["plan_id"], id_map),
                plan_name=row["plan_name"],
                workout_day_id=_remap_id(row["workout_day_id"], id_map),
                workout_day_name=row["workout_day_name"],
                start_time=parse_datetime(row["start_time"]),
                end_time=parse_datetime(row["end_time"]) if row["end_time"] else None,
                date=parse_datetime(row["date"]).date()
                if row["date"]
                else parse_datetime(row["start_time"]).date(),
                notes=row["notes"],
                score=row["score"],
            )
            sessions_count += 1

        record_rows = conn.execute(
            """
            SELECT er.id, er.session_id, er.exercise_name, er.target_sets,
                   er.target_reps, er.target_weight, er.target_rest_seconds,
                   er.target_sets_range, er.target_reps_range, er.note, er."order"
            FROM workouts_exerciserecord er
            JOIN workouts_workoutsession ws ON ws.id = er.session_id
            WHERE ws.user_id=?
            ORDER BY er."order", er.exercise_name
            """,
            (source_user_id,),
        ).fetchall()

        for row in record_rows:
            ExerciseRecord.objects.create(
                id=_remap_id(row["id"], id_map),
                session_id=_remap_id(row["session_id"], id_map),
                exercise_name=row["exercise_name"],
                target_sets=row["target_sets"],
                target_reps=row["target_reps"],
                target_weight=row["target_weight"],
                target_rest_seconds=row["target_rest_seconds"],
                target_sets_range=row["target_sets_range"],
                target_reps_range=row["target_reps_range"],
                note=row["note"],
                order=row["order"],
            )
            exercise_records_count += 1

        set_rows = conn.execute(
            """
            SELECT sr.id, sr.exercise_record_id, sr.reps, sr.weight,
                   sr.completed, sr."order"
            FROM workouts_setrecord sr
            JOIN workouts_exerciserecord er ON er.id = sr.exercise_record_id
            JOIN workouts_workoutsession ws ON ws.id = er.session_id
            WHERE ws.user_id=?
            ORDER BY sr."order"
            """,
            (source_user_id,),
        ).fetchall()

        for row in set_rows:
            SetRecord.objects.create(
                id=_remap_id(row["id"], id_map),
                exercise_record_id=_remap_id(row["exercise_record_id"], id_map),
                reps=row["reps"],
                weight=row["weight"],
                completed=bool(row["completed"]),
                order=row["order"],
            )
            set_records_count += 1

    finally:
        conn.close()

    return SqliteRestoreResult(
        plans_count=plans_count,
        sessions_count=sessions_count,
        exercise_records_count=exercise_records_count,
        set_records_count=set_records_count,
        source_email=source_user["email"],
        target_email=target_email,
        username=target_user.username,
        warnings=warnings,
    )
