from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from workouts.models import WorkoutPlan, WorkoutSession
from workouts.services.seed_test_account import seed_test_account

User = get_user_model()


class SeedTestAccountTestCase(TestCase):
    def test_seed_test_account_service(self):
        email = "test_custom@example.com"
        result = seed_test_account(
            email=email,
            username="test_custom",
            password="custompassword123",
            reset_existing=True,
            num_sessions=10,
        )
        self.assertEqual(result.user_email, email)
        self.assertEqual(result.plans_count, 3)
        self.assertEqual(result.sessions_count, 10)
        self.assertGreater(result.total_sets_count, 0)

        user = User.objects.get(email=email)
        self.assertTrue(user.is_active)
        self.assertTrue(user.profile.is_email_verified)
        self.assertEqual(user.workout_plans.count(), 3)
        self.assertEqual(user.workout_sessions.count(), 10)

    def test_seed_management_command(self):
        call_command(
            "seed_test_account",
            email="test_cmd@example.com",
            username="test_cmd",
            password="cmdpassword123",
            sessions=5,
            reset=True,
        )
        user = User.objects.get(email="test_cmd@example.com")
        self.assertEqual(user.workout_plans.count(), 3)
        self.assertEqual(user.workout_sessions.count(), 5)
