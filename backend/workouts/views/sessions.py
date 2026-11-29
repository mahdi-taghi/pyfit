from django.conf import settings
from django.db import IntegrityError
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ..models import WorkoutDay, WorkoutPlan, WorkoutSession
from ..serializers import WorkoutSessionSerializer

class WorkoutSessionViewSet(viewsets.ModelViewSet):
    """ViewSet for workout sessions"""

    serializer_class = WorkoutSessionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return WorkoutSession.objects.filter(user=self.request.user)

    def create(self, request, *args, **kwargs):
        """Create a workout session with nested exercises and sets"""
        try:
            data = request.data.copy()

            # Handle plan_id from frontend (convert planId to plan)
            plan_id = data.pop("planId", None) or data.pop("plan_id", None)
            plan = None
            if plan_id:
                try:
                    plan = WorkoutPlan.objects.get(id=plan_id, user=request.user)
                    # Keep planId in data for serializer, but also store plan object for later
                    data["planId"] = str(plan.id)
                    data["plan_name"] = plan.name
                except WorkoutPlan.DoesNotExist:
                    return Response(
                        {"error": "Workout plan not found"},
                        status=status.HTTP_404_NOT_FOUND,
                    )
            else:
                return Response(
                    {"error": "planId is required"}, status=status.HTTP_400_BAD_REQUEST
                )

            # Handle workout_day_id (convert workoutDayId to workout_day)
            workout_day_id = data.pop("workoutDayId", None) or data.pop(
                "workout_day_id", None
            )
            if workout_day_id:
                try:
                    workout_day = WorkoutDay.objects.get(id=workout_day_id, plan=plan)
                    data["workoutDayId"] = str(workout_day.id)
                    data["workout_day_name"] = workout_day.name
                except WorkoutDay.DoesNotExist:
                    return Response(
                        {"error": "Workout day not found"},
                        status=status.HTTP_404_NOT_FOUND,
                    )

            # Convert exerciseName to exercise_name for each exercise
            if "exercises" in data and isinstance(data["exercises"], list):
                for exercise in data["exercises"]:
                    if "exerciseName" in exercise and "exercise_name" not in exercise:
                        exercise["exercise_name"] = exercise.pop("exerciseName")

            # Let the serializer handle the creation (including exercises and sets)
            serializer = self.get_serializer(data=data)
            serializer.is_valid(raise_exception=True)

            # Create the session with required relations so serializer.instance is set
            save_kwargs = {
                "user": request.user,
                "plan": plan,
            }
            if workout_day_id:
                save_kwargs["workout_day"] = workout_day
            session = serializer.save(**save_kwargs)

            headers = self.get_success_headers(serializer.data)
            return Response(
                serializer.data, status=status.HTTP_201_CREATED, headers=headers
            )
        except IntegrityError as e:
            # Handle database integrity errors (e.g., unique constraint violations)
            import traceback

            error_message = str(e)
            error_traceback = traceback.format_exc()

            # Log the full error for debugging (in development)
            if settings.DEBUG:
                print(f"IntegrityError details: {error_message}")
                print(f"Traceback: {error_traceback}")

            # Try to extract a more user-friendly message
            if (
                "UNIQUE constraint" in error_message
                or "unique constraint" in error_message
            ):
                return Response(
                    {
                        "error": "A record with this information already exists. Please try again."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            elif (
                "FOREIGN KEY constraint" in error_message
                or "foreign key constraint" in error_message
            ):
                return Response(
                    {
                        "error": "Invalid reference to related data. Please check your input."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            elif (
                "NOT NULL constraint" in error_message
                or "not null constraint" in error_message
            ):
                return Response(
                    {"error": "Required field is missing. Please check your input."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            else:
                # In development, include more details
                if settings.DEBUG:
                    return Response(
                        {"error": f"Database integrity error: {error_message}"},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                else:
                    return Response(
                        {
                            "error": "Database integrity error. Please check your input and try again."
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )
        except Exception as e:
            # Catch any other unexpected errors
            return Response(
                {
                    "error": f"An error occurred while creating the workout session: {str(e)}"
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=False, methods=["get"])
    def active(self, request):
        """Get active workout session (not finished)"""
        active_session = WorkoutSession.objects.filter(
            user=request.user, end_time__isnull=True
        ).first()

        if active_session:
            serializer = self.get_serializer(active_session)
            return Response(serializer.data)
        return Response(None)

    @action(detail=True, methods=["post"])
    def finish(self, request, pk=None):
        """Finish a workout session"""
        session = self.get_object()
        if session.end_time:
            return Response(
                {"error": "Session already finished"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        session.end_time = timezone.now()
        if "score" in request.data:
            session.score = request.data["score"]
        if "notes" in request.data:
            session.notes = request.data["notes"]
        session.save()

        serializer = self.get_serializer(session)
        return Response(serializer.data)
