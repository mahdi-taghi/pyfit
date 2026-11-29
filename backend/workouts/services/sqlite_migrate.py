import sqlite3
from dataclasses import dataclass, field
from pathlib import Path

from django.contrib.auth.models import User
from django.db import connections, transaction
from django.db.models.signals import post_save

from workouts.models import (
    AIRequestUsage,
    Exercise,
    ExerciseRecord,
    SetRecord,
    UserProfile,
    WorkoutDay,
    WorkoutPlan,
    WorkoutSession,
    create_user_profile,
    save_user_profile,
)
from workouts.services.paths import resolve_project_file_path
from workouts.services.sqlite_restore import get_sqlite_backup_summary, import_from_sqlite


SQLITE_SOURCE_ALIAS = "sqlite_source"


@dataclass
class SqliteMigrateResult:
    mode: str
    users_count: int = 0
    profiles_count: int = 0
    ai_usage_count: int = 0
    plans_count: int = 0
    sessions_count: int = 0
    exercise_records_count: int = 0
    set_records_count: int = 0
    warnings: list[str] = field(default_factory=list)


def _ensure_postgresql_target() -> None:
    if connections["default"].vendor != "postgresql":
        raise ValueError(
            "Target database must be PostgreSQL. "
            "Set DJANGO_DB_ENGINE=django.db.backends.postgresql in .env"
        )


def _validate_sqlite_file(path: Path) -> None:
    conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        tables = {
            row[0]
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            ).fetchall()
        }
        required = {"auth_user", "workouts_workoutplan", "workouts_workoutsession"}
        missing = required - tables
        if missing:
            raise ValueError(
                "File is not a valid gymApp SQLite database. "
                f"Missing tables: {', '.join(sorted(missing))}"
            )
    finally:
        conn.close()


def _register_sqlite_source(path: Path) -> str:
    alias = SQLITE_SOURCE_ALIAS
    connections.databases[alias] = {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": str(path),
        "ATOMIC_REQUESTS": False,
        "AUTOCOMMIT": True,
        "CONN_MAX_AGE": 0,
        "CONN_HEALTH_CHECKS": False,
        "OPTIONS": {},
        "TIME_ZONE": None,
        "USER": "",
        "PASSWORD": "",
        "HOST": "",
        "PORT": "",
        "TEST": {},
    }
    if alias in connections:
        connections[alias].close()
    return alias


def _reset_auth_user_sequence() -> None:
    if connections["default"].vendor != "postgresql":
        return
    with connections["default"].cursor() as cursor:
        cursor.execute(
            """
            SELECT setval(
                pg_get_serial_sequence('auth_user', 'id'),
                COALESCE((SELECT MAX(id) FROM auth_user), 1),
                true
            )
            """
        )


def _unique_username(source_user: User) -> str:
    username = source_user.username
    if not User.objects.filter(username=username).exclude(email=source_user.email).exists():
        return username
    base = username
    counter = 1
    while User.objects.filter(username=f"{base}{counter}").exists():
        counter += 1
    return f"{base}{counter}"


def _sync_users_and_profiles(alias: str, result: SqliteMigrateResult) -> None:
    for source_user in User.objects.using(alias).all().iterator():
        target_user = User.objects.filter(email=source_user.email).first()
        if target_user:
            result.warnings.append(
                f"User {source_user.email} already exists in PostgreSQL; keeping existing account."
            )
        else:
            target_user = User.objects.create(
                username=_unique_username(source_user),
                email=source_user.email,
                password=source_user.password,
                first_name=source_user.first_name,
                last_name=source_user.last_name,
                is_staff=source_user.is_staff,
                is_active=source_user.is_active,
                is_superuser=source_user.is_superuser,
                last_login=source_user.last_login,
                date_joined=source_user.date_joined,
            )
            result.users_count += 1

        source_profile = (
            UserProfile.objects.using(alias).filter(user_id=source_user.id).first()
        )
        if not source_profile:
            continue

        profile, created = UserProfile.objects.update_or_create(
            user=target_user,
            defaults={
                "role": source_profile.role,
                "ai_quotas": source_profile.ai_quotas,
                "is_email_verified": source_profile.is_email_verified,
                "email_verification_sent_at": source_profile.email_verification_sent_at,
            },
        )
        if created:
            result.profiles_count += 1

        for usage in AIRequestUsage.objects.using(alias).filter(user_id=source_user.id):
            AIRequestUsage.objects.update_or_create(
                user=target_user,
                section=usage.section,
                defaults={"used": usage.used},
            )

    _reset_auth_user_sequence()


def _copy_model_rows(model, alias: str) -> int:
    count = 0
    for obj in model.objects.using(alias).all().iterator():
        field_values = {}
        for field in model._meta.fields:
            value = getattr(obj, field.name)
            if field.is_relation and field.many_to_one:
                field_values[field.attname] = None if value is None else value.pk
            else:
                field_values[field.name] = value
        model.objects.create(**field_values)
        count += 1
    return count


@transaction.atomic
def migrate_sqlite_to_postgres(
    path: str | Path,
    merge: bool = False,
) -> SqliteMigrateResult:
    """
    Copy gymApp data from SQLite into PostgreSQL.

    - merge=False: PostgreSQL must be empty (except Django system tables).
    - merge=True: keep existing PostgreSQL data and add/import from the backup file.
    """
    _ensure_postgresql_target()
    resolved = (
        resolve_project_file_path(path) if isinstance(path, str) else Path(path).resolve()
    )
    _validate_sqlite_file(resolved)

    result = SqliteMigrateResult(mode="merge" if merge else "full")
    alias = _register_sqlite_source(resolved)

    if merge:
        _sync_users_and_profiles(alias, result)

        summary = get_sqlite_backup_summary(resolved)
        if not summary:
            result.warnings.append("No workout data found in SQLite backup.")
            return result

        for item in summary:
            import_result = import_from_sqlite(
                resolved,
                source_email=item.email,
                target_email=item.email,
            )
            result.plans_count += import_result.plans_count
            result.sessions_count += import_result.sessions_count
            result.exercise_records_count += import_result.exercise_records_count
            result.set_records_count += import_result.set_records_count
            result.warnings.extend(import_result.warnings)

        return result

    if User.objects.exists():
        raise ValueError(
            "PostgreSQL already contains users. "
            "Use --merge to add backup data without deleting existing records, "
            "or start with an empty PostgreSQL database."
        )

    post_save.disconnect(create_user_profile, sender=User)
    post_save.disconnect(save_user_profile, sender=User)
    try:
        result.users_count = _copy_model_rows(User, alias)
    finally:
        post_save.connect(create_user_profile, sender=User)
        post_save.connect(save_user_profile, sender=User)

    _reset_auth_user_sequence()
    result.profiles_count = _copy_model_rows(UserProfile, alias)
    result.ai_usage_count = _copy_model_rows(AIRequestUsage, alias)
    result.plans_count = _copy_model_rows(WorkoutPlan, alias)
    _copy_model_rows(WorkoutDay, alias)
    _copy_model_rows(Exercise, alias)
    result.sessions_count = _copy_model_rows(WorkoutSession, alias)
    result.exercise_records_count = _copy_model_rows(ExerciseRecord, alias)
    result.set_records_count = _copy_model_rows(SetRecord, alias)

    return result
