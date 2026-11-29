from django.contrib import admin, messages
from django.shortcuts import render

from workouts.services.backup_import import import_backup_from_file
from workouts.services.sqlite_restore import get_sqlite_backup_summary, import_from_sqlite


def import_backup_view(request):
    """Admin page for importing historical workout data from JSON or SQLite backup."""
    default_sqlite_path = "backups/workouts.sqlite3"
    default_json_path = "data/gymapp_backup.json"
    default_source_email = ""
    default_target_email = ""

    import_type = request.POST.get("import_type", "sqlite") if request.method == "POST" else "sqlite"
    file_path = (
        request.POST.get("file_path", default_sqlite_path).strip()
        if request.method == "POST"
        else default_sqlite_path
    )
    source_email = (
        request.POST.get("source_email", default_source_email).strip()
        if request.method == "POST"
        else default_source_email
    )
    target_email = (
        request.POST.get("target_email", default_target_email).strip()
        if request.method == "POST"
        else default_target_email
    )
    json_email = (
        request.POST.get("json_email", default_source_email).strip()
        if request.method == "POST"
        else default_source_email
    )

    backup_users = []
    backup_users_error = ""
    if import_type == "sqlite" and file_path:
        try:
            backup_users = get_sqlite_backup_summary(file_path)
        except (FileNotFoundError, ValueError) as exc:
            backup_users_error = str(exc)

    context = {
        **admin.site.each_context(request),
        "title": "Import historical data",
        "opts": WorkoutPlanAdminOpts(),
        "import_type": import_type,
        "file_path": file_path,
        "source_email": source_email,
        "target_email": target_email,
        "json_email": json_email,
        "json_file_path": default_json_path,
        "backup_users": backup_users,
        "backup_users_error": backup_users_error,
    }

    if request.method == "POST":
        action = request.POST.get("action", "import")

        if action == "preview" and import_type == "sqlite":
            if backup_users_error:
                messages.error(request, backup_users_error)
            elif backup_users:
                messages.info(
                    request,
                    "Users with workout data: "
                    + ", ".join(
                        f"{item.email} ({item.plans_count} plans, {item.sessions_count} sessions)"
                        for item in backup_users
                    ),
                )
            else:
                messages.warning(request, "No users with workout data found in this backup.")
            return render(request, "admin/workouts/import_backup.html", context)

        if not file_path:
            messages.error(request, "File path is required.")
        elif import_type == "sqlite":
            if not source_email:
                messages.error(request, "Source email is required.")
            elif not target_email:
                messages.error(request, "Target email is required.")
            else:
                try:
                    result = import_from_sqlite(
                        file_path,
                        source_email=source_email,
                        target_email=target_email,
                    )
                    messages.success(
                        request,
                        f"Restored {result.plans_count} plan(s), "
                        f"{result.sessions_count} session(s), "
                        f"{result.exercise_records_count} exercise record(s), and "
                        f"{result.set_records_count} set record(s) from "
                        f"{result.source_email} to {result.target_email} "
                        f"({result.username}).",
                    )
                    for warning in result.warnings:
                        messages.warning(request, warning)
                except FileNotFoundError as exc:
                    messages.error(request, str(exc))
                except ValueError as exc:
                    messages.error(request, str(exc))
                except Exception as exc:
                    messages.error(request, f"Restore failed: {exc}")
        else:
            if not json_email:
                messages.error(request, "User email is required.")
            else:
                try:
                    result = import_backup_from_file(file_path, json_email)
                    messages.success(
                        request,
                        f"Imported {result.plans_count} plan(s) and "
                        f"{result.sessions_count} session(s) for {result.user_email} "
                        f"({result.username}).",
                    )
                    for warning in result.warnings:
                        messages.warning(request, warning)
                except FileNotFoundError as exc:
                    messages.error(request, str(exc))
                except ValueError as exc:
                    messages.error(request, str(exc))
                except Exception as exc:
                    messages.error(request, f"Import failed: {exc}")

    return render(request, "admin/workouts/import_backup.html", context)


class WorkoutPlanAdminOpts:
    """Minimal opts object so the admin template breadcrumbs render correctly."""

    app_label = "workouts"
    model_name = "workoutplan"
    verbose_name = "workout plan"
    verbose_name_plural = "workout plans"

    @property
    def app_config(self):
        from django.apps import apps

        return apps.get_app_config(self.app_label)
