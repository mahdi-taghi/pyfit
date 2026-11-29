"""
Migrate all data from a gymApp SQLite database into PostgreSQL.

Examples:
  # First-time migration from local SQLite to empty PostgreSQL
  python manage.py migrate_sqlite_to_postgres backend/db.sqlite3

  # Add server backup data without deleting existing PostgreSQL records
  python manage.py migrate_sqlite_to_postgres backups/workouts.sqlite3 --merge
"""
from django.core.management.base import BaseCommand, CommandError

from workouts.services.sqlite_migrate import migrate_sqlite_to_postgres


class Command(BaseCommand):
    help = "Migrate gymApp data from SQLite into PostgreSQL"

    def add_arguments(self, parser):
        parser.add_argument(
            "path",
            nargs="?",
            default="backend/db.sqlite3",
            help="Path to db.sqlite3 file",
        )
        parser.add_argument(
            "--merge",
            action="store_true",
            help="Merge backup data into existing PostgreSQL without deleting records",
        )

    def handle(self, *args, **options):
        try:
            result = migrate_sqlite_to_postgres(
                options["path"],
                merge=options["merge"],
            )
        except FileNotFoundError as exc:
            raise CommandError(str(exc)) from exc
        except ValueError as exc:
            raise CommandError(str(exc)) from exc

        for warning in result.warnings:
            self.stdout.write(self.style.WARNING(warning))

        if result.mode == "merge":
            self.stdout.write(
                self.style.SUCCESS(
                    f"Merged backup into PostgreSQL: "
                    f"{result.plans_count} plan(s), {result.sessions_count} session(s), "
                    f"{result.exercise_records_count} exercise record(s), "
                    f"{result.set_records_count} set record(s), "
                    f"{result.users_count} new user(s), "
                    f"{result.profiles_count} new profile(s)."
                )
            )
        else:
            self.stdout.write(
                self.style.SUCCESS(
                    f"Migrated SQLite to PostgreSQL: "
                    f"{result.users_count} user(s), "
                    f"{result.profiles_count} profile(s), "
                    f"{result.ai_usage_count} AI usage row(s), "
                    f"{result.plans_count} plan(s), "
                    f"{result.sessions_count} session(s), "
                    f"{result.exercise_records_count} exercise record(s), "
                    f"{result.set_records_count} set record(s)."
                )
            )
