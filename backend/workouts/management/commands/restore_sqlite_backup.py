"""
Restore workout data from a gymApp SQLite backup (db.sqlite3).
Usage:
  python manage.py restore_sqlite_backup backups/workouts.sqlite3 \\
      --source-email athlete@example.com
"""
from django.core.management.base import BaseCommand, CommandError

from workouts.services.sqlite_restore import (
    get_sqlite_backup_summary,
    import_from_sqlite,
)


class Command(BaseCommand):
    help = "Restore workout plans and sessions from a gymApp SQLite backup file"

    def add_arguments(self, parser):
        parser.add_argument(
            "path",
            help="Path to db.sqlite3 backup file",
        )
        parser.add_argument(
            "--source-email",
            help="Email of the user in the backup database",
        )
        parser.add_argument(
            "--target-email",
            help="Email of the user in the current database (defaults to source email)",
        )
        parser.add_argument(
            "--list-users",
            action="store_true",
            help="List users with workout data in the backup and exit",
        )

    def handle(self, *args, **options):
        path = options["path"]

        try:
            if options["list_users"]:
                summary = get_sqlite_backup_summary(path)
                if not summary:
                    self.stdout.write("No users with workout data found in backup.")
                    return
                self.stdout.write("Users with workout data in backup:")
                for item in summary:
                    self.stdout.write(
                        f"  - {item.email} ({item.username}): "
                        f"{item.plans_count} plan(s), {item.sessions_count} session(s)"
                    )
                return

            if not options["source_email"]:
                raise CommandError("--source-email is required unless using --list-users.")

            result = import_from_sqlite(
                path,
                source_email=options["source_email"],
                target_email=options.get("target_email"),
            )
        except FileNotFoundError as exc:
            raise CommandError(str(exc)) from exc
        except ValueError as exc:
            raise CommandError(str(exc)) from exc

        for warning in result.warnings:
            self.stdout.write(self.style.WARNING(warning))

        self.stdout.write(
            self.style.SUCCESS(
                f"Restored from {result.source_email} to {result.target_email} "
                f"({result.username}): "
                f"{result.plans_count} plan(s), {result.sessions_count} session(s), "
                f"{result.exercise_records_count} exercise record(s), "
                f"{result.set_records_count} set record(s)."
            )
        )
