from django.contrib.auth.models import User
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from workouts.models import WorkoutDay, WorkoutPlan, WorkoutSession


@override_settings(SEED_TEST_USER=False)
class WorkoutSessionAPITestCase(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="sessionuser",
            email="sessionuser@example.com",
            password="SecurePass123!",
        )
        self.user.is_active = True
        self.user.save()
        self.client.force_login(self.user)

        self.plan = WorkoutPlan.objects.create(
            user=self.user,
            name="Session Plan",
            title="For session tests",
            duration_days=1,
        )
        self.day = WorkoutDay.objects.create(plan=self.plan, name="Day 1", order=0)
        self.sessions_url = "/api/sessions/"

    def test_create_session_with_exercises(self):
        payload = {
            "planId": str(self.plan.id),
            "workoutDayId": str(self.day.id),
            "exercises": [
                {
                    "exerciseName": "Squat",
                    "targetSets": 3,
                    "targetReps": 8,
                    "targetWeight": 100,
                    "sets": [
                        {"reps": 8, "weight": 100, "completed": True},
                        {"reps": 8, "weight": 100, "completed": False},
                    ],
                }
            ],
        }
        response = self.client.post(self.sessions_url, payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["planName"], "Session Plan")
        self.assertEqual(len(response.data["exercises"]), 1)

        session = WorkoutSession.objects.get(id=response.data["id"])
        self.assertIsNone(session.end_time)
        self.assertEqual(session.exercises.count(), 1)
        self.assertEqual(session.exercises.first().sets.count(), 2)

    def test_active_session_endpoint(self):
        active = WorkoutSession.objects.create(
            user=self.user,
            plan=self.plan,
            plan_name=self.plan.name,
            workout_day=self.day,
            workout_day_name=self.day.name,
        )
        WorkoutSession.objects.create(
            user=self.user,
            plan=self.plan,
            plan_name=self.plan.name,
            workout_day=self.day,
            workout_day_name=self.day.name,
            end_time=timezone.now(),
        )

        response = self.client.get("/api/sessions/active/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["id"], str(active.id))

    def test_finish_session(self):
        session = WorkoutSession.objects.create(
            user=self.user,
            plan=self.plan,
            plan_name=self.plan.name,
            workout_day=self.day,
            workout_day_name=self.day.name,
        )
        response = self.client.post(
            f"/api/sessions/{session.id}/finish/",
            {"score": 9, "notes": "Strong workout"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        session.refresh_from_db()
        self.assertIsNotNone(session.end_time)
        self.assertEqual(session.score, 9)
        self.assertEqual(session.notes, "Strong workout")

    def test_create_session_requires_plan_id(self):
        response = self.client.post(self.sessions_url, {"exercises": []}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
