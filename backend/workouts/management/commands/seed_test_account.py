"""
Management command to create or populate a full test account with complete workout plans and session history.
Usage:
    python manage.py seed_test_account
    python manage.py seed_test_account --reset
    python manage.py seed_test_account --email demo@example.com --reset
"""
from django.core.management.base import BaseCommand
from workouts.services.seed_test_account import seed_test_account


class Command(BaseCommand):
    help = "Seed test user account with 3 workout plans and rich session history."

    def add_arguments(self, parser):
        parser.add_argument(
            "--email",
            default="test@example.com",
            help="Test user email (default: test@example.com)",
        )
        parser.add_argument(
            "--username",
            default="test",
            help="Test user username (default: test)",
        )
        parser.add_argument(
            "--password",
            default=None,
            help="Optional password for the local sample account",
        )
        parser.add_argument(
            "--role",
            default="trainer",
            choices=["trainer", "coach", "user"],
            help="User profile role (default: trainer)",
        )
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete existing plans and sessions for this user before re-seeding",
        )
        parser.add_argument(
            "--sessions",
            type=int,
            default=28,
            help="Number of workout sessions to generate (default: 28)",
        )

    def handle(self, *args, **options):
        email = options["email"].strip()
        username = options["username"].strip()
        password = options["password"]
        role = options["role"]
        reset = options["reset"]
        sessions = options["sessions"]

        self.stdout.write(
            self.style.NOTICE(f"Seeding test account for {username} ({email})...")
        )

        result = seed_test_account(
            email=email,
            username=username,
            password=password,
            role=role,
            reset_existing=reset,
            num_sessions=sessions,
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"Successfully prepared test account:\n"
                f" - Email: {result.user_email}\n"
                f" - Username: {result.username}\n"
                f" - Plans created: {result.plans_count}\n"
                f" - Sessions created: {result.sessions_count}\n"
                f" - Total logged sets: {result.total_sets_count}\n"
                f" - Status: Active & Email Verified"
            )
        )
