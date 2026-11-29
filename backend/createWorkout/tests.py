from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APITestCase

from workouts.models import AIRequestUsage
from .exceptions import WorkoutAIProviderError


class CodexGenerationTests(APITestCase):
    @override_settings(PYFIT_CODEX_SOCKET="/tmp/test-pyfit.sock")
    @patch("createWorkout.src.codex_client.request_workout")
    def test_provider_failure_restores_quota_for_retry(self, provider):
        user = get_user_model().objects.create_user(username="athlete")
        self.client.force_authenticate(user)
        data = dict(age=30, gender="male", height=175, weight=75, goal="general_health",
                    experience="beginner", training_days=2)
        provider.side_effect = WorkoutAIProviderError("busy")
        response = self.client.post("/api/ai/workout-plans/generate/", data, format="json")
        self.assertEqual(response.status_code, 502)
        self.assertEqual(AIRequestUsage.objects.get(user=user, section="workout_plan").used, 0)

    def test_paused_imports_do_not_call_providers(self):
        for endpoint in ("ocr", "ocr-llm", "text"):
            with self.subTest(endpoint=endpoint):
                response = self.client.post(f"/api/plans/{endpoint}/", {}, format="json")
                self.assertEqual(response.status_code, 503)
