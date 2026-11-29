"""
Import gymapp_backup.json into the database for a given user (by email).
Usage: python manage.py import_backup [path_to_json] --email athlete@example.com
"""
from django.core.management.base import BaseCommand, CommandError

from workouts.services.backup_import import import_backup_from_file


class Command(BaseCommand):
    help = "Import backup JSON (plans + sessions) for the account selected by --email"

    def add_arguments(self, parser):
        parser.add_argument(
            "path",
            nargs="?",
            default="data/gymapp_backup.json",
            help="Path to backup JSON file",
        )
        parser.add_argument(
            "--email",
            required=True,
            help="User email to attach imported data to",
        )

    def handle(self, *args, **options):
        path = options["path"]
        email = options["email"].strip()

        try:
            result = import_backup_from_file(path, email)
        except FileNotFoundError as exc:
            raise CommandError(str(exc)) from exc
        except ValueError as exc:
            raise CommandError(str(exc)) from exc

        if result.user_created:
            self.stdout.write(
                self.style.WARNING(
                    f"Created user {result.username} ({result.user_email}). Set password if needed."
                )
            )
        else:
            self.stdout.write(f"Using user {result.username} ({result.user_email})")

        for warning in result.warnings:
            if not result.user_created:
                self.stdout.write(self.style.WARNING(warning))

        self.stdout.write(
            self.style.SUCCESS(
                f"Imported {result.plans_count} plan(s) and "
                f"{result.sessions_count} session(s) for {result.user_email}."
            )
        )
