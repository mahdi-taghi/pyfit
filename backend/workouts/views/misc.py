from django.db import connection
from django.db.models import Q
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from ..ai_quota import get_user_ai_quota_state
from ..models import Exercise, ExerciseRecord

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def exercise_suggestions_view(request):
    """Return unique exercise name suggestions for the current user."""
    query = (request.query_params.get("q") or "").strip()
    try:
        limit = int(request.query_params.get("limit", 20))
    except (TypeError, ValueError):
        limit = 20
    limit = max(1, min(limit, 50))

    plan_exercises = Exercise.objects.filter(
        Q(workout_day__plan__user=request.user) | Q(plan__user=request.user)
    ).order_by("name")
    session_exercises = ExerciseRecord.objects.filter(
        session__user=request.user
    ).order_by("-session__start_time")

    if query:
        plan_exercises = plan_exercises.filter(name__icontains=query)
        session_exercises = session_exercises.filter(exercise_name__icontains=query)

    plan_names = list(plan_exercises.values_list("name", flat=True))
    session_names = list(session_exercises.values_list("exercise_name", flat=True))

    suggestions = []
    seen = set()
    for name in plan_names + session_names:
        normalized = (name or "").strip().lower()
        if not normalized or normalized in seen:
            continue
        seen.add(normalized)
        suggestions.append(name.strip())
        if len(suggestions) >= limit:
            break

    return Response({"suggestions": suggestions})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def ai_quota_status_view(request):
    """Return the current user's AI quota state for all AI sections."""
    sections = ["workout_plan", "ocr_landingai", "ocr_llm", "text_plan"]
    return Response(
        {
            section: get_user_ai_quota_state(request.user, section).as_dict()
            for section in sections
        }
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def health_check_view(request):
    """Health check endpoint for Docker Compose and deployment orchestration."""
    db_ok = True
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
    except Exception:
        db_ok = False

    status_code = status.HTTP_200_OK if db_ok else status.HTTP_503_SERVICE_UNAVAILABLE
    return Response(
        {
            "status": "ok" if db_ok else "unhealthy",
            "database": db_ok,
        },
        status=status_code,
    )
