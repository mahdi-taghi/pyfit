import uuid

from django.contrib.auth.models import User
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from workouts.models import Exercise, WorkoutDay, WorkoutPlan


@override_settings(SEED_TEST_USER=False)
class WorkoutPlanAPITestCase(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="planuser",
            email="planuser@example.com",
            password="SecurePass123!",
        )
        self.user.is_active = True
        self.user.save()
        self.client.force_login(self.user)
        self.plans_url = "/api/plans/"

    def test_list_seeds_default_plan_for_new_user(self):
        response = self.client.get(self.plans_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.data["results"] if isinstance(response.data, dict) else response.data
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["name"], "Two-Day Starter")

    def test_create_plan_with_nested_days(self):
        payload = {
            "name": "Custom Plan",
            "title": "Test plan",
            "duration_days": 2,
            "workoutDays": [
                {
                    "name": "Day 1",
                    "exercises": [
                        {
                            "name": "Bench Press",
                            "sets": 3,
                            "reps": 10,
                            "weight": 60,
                            "rest_seconds": 90,
                        }
                    ],
                }
            ],
        }
        response = self.client.post(self.plans_url, payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        plan = WorkoutPlan.objects.get(name="Custom Plan", user=self.user)
        self.assertEqual(plan.workout_days.count(), 1)
        day = plan.workout_days.first()
        self.assertEqual(day.exercises.count(), 1)
        self.assertEqual(day.exercises.first().name, "Bench Press")

    def test_user_cannot_access_other_users_plan(self):
        other = User.objects.create_user(
            username="other",
            email="other@example.com",
            password="SecurePass123!",
        )
        plan = WorkoutPlan.objects.create(user=other, name="Private Plan")
        response = self.client.get(f"/api/plans/{plan.id}/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_delete_plan(self):
        plan = WorkoutPlan.objects.create(user=self.user, name="Delete Me")
        response = self.client.delete(f"/api/plans/{plan.id}/")
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(WorkoutPlan.objects.filter(id=plan.id).exists())
