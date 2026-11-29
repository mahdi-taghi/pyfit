from django.conf import settings
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from workouts.ai_quota import (
    AIQuotaExceeded,
    ai_quota_error_response,
    consume_user_ai_quota,
    release_user_ai_quota,
)

from .exceptions import (
    WorkoutAIConfigError,
    WorkoutAIJSONError,
    WorkoutAIProviderError,
)
from .serializers import AIWorkoutPlanSerializer, WorkoutGenerationRequestSerializer
from .services import normalize_ai_plan, validate_plan_structure


def _ai_settings():
    api_key = getattr(settings, "AI_API_KEY", "") or ""
    base_url = getattr(settings, "AI_OPENAI_BASE_URL", "") or ""
    return {
        "api_key": api_key,
        "base_url": base_url,
        "model": getattr(settings, "AI_WORKOUT_MODEL", "gpt-4o-mini"),
        "temperature": getattr(settings, "AI_WORKOUT_TEMPERATURE", 0.4),
        "max_tokens": getattr(settings, "AI_WORKOUT_MAX_TOKENS", 4000),
        "timeout": getattr(settings, "AI_WORKOUT_TIMEOUT", 120.0),
    }


class GenerateWorkoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        input_serializer = WorkoutGenerationRequestSerializer(data=request.data)
        if not input_serializer.is_valid():
            return Response(
                {"error": "Invalid input", "details": input_serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ai_cfg = _ai_settings()
        codex_socket = settings.PYFIT_CODEX_SOCKET
        if not codex_socket and not ai_cfg["api_key"].strip():
            return Response(
                {
                    "error": "AI is not configured. Set METIS_API_KEY or OPENAI_API_KEY in .env."
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if not codex_socket and not ai_cfg["base_url"].strip():
            return Response(
                {
                    "error": "AI base URL is not configured. Set METIS_OPENAI_BASE_URL or OPENAI_BASE_URL."
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        validated = input_serializer.validated_data.copy()
        training_days = validated["training_days"]

        try:
            consume_user_ai_quota(request.user, "workout_plan")
        except AIQuotaExceeded as exc:
            return Response(
                ai_quota_error_response(exc.state),
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        try:
            response = self._generate(validated, training_days, ai_cfg, codex_socket)
        except Exception:
            release_user_ai_quota(request.user, "workout_plan")
            raise
        if response.status_code >= 500:
            release_user_ai_quota(request.user, "workout_plan")
        return response

    @staticmethod
    def _generate(validated, training_days, ai_cfg, codex_socket):
        try:
            if codex_socket:
                from .src.codex_client import request_workout
                raw_plan = request_workout(validated, codex_socket, ai_cfg["timeout"])
            else:
                from .src.llm_handler import generate_workout_plan

                raw_plan = generate_workout_plan(
                    validated,
                    api_key=ai_cfg["api_key"],
                    base_url=ai_cfg["base_url"],
                    model=ai_cfg["model"],
                    temperature=ai_cfg["temperature"],
                    max_tokens=ai_cfg["max_tokens"],
                    timeout=ai_cfg["timeout"],
                )
        except WorkoutAIConfigError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except WorkoutAIJSONError as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        except WorkoutAIProviderError as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        normalized = normalize_ai_plan(raw_plan, training_days)
        structure_errors = validate_plan_structure(normalized, training_days)
        if structure_errors:
            return Response(
                {
                    "error": "AI generated an invalid workout plan structure",
                    "details": structure_errors,
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        output_serializer = AIWorkoutPlanSerializer(
            data=normalized,
            context={"training_days": training_days},
        )
        if not output_serializer.is_valid():
            return Response(
                {
                    "error": "AI generated invalid workout plan",
                    "details": output_serializer.errors,
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(output_serializer.validated_data, status=status.HTTP_200_OK)
