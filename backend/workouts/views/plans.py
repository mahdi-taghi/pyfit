from django.db import transaction
from rest_framework import status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ..data.default_plan import ensure_default_plan
from ..models import Exercise, WorkoutDay, WorkoutPlan
from ..serializers import WorkoutPlanSerializer

class WorkoutPlanViewSet(viewsets.ModelViewSet):
    """ViewSet for workout plans"""

    serializer_class = WorkoutPlanSerializer
    permission_classes = [IsAuthenticated]

    def _ensure_default_plan(self, user):
        ensure_default_plan(user)

    def get_queryset(self):
        return WorkoutPlan.objects.filter(user=self.request.user)

    def list(self, request, *args, **kwargs):
        self._ensure_default_plan(request.user)
        return super().list(request, *args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def create(self, request, *args, **kwargs):
        """Create a workout plan with nested workout days or exercises"""
        data = request.data.copy()

        workout_days_data = data.pop("workoutDays", None) or data.pop(
            "workout_days", None
        )
        exercises_data = data.pop("exercises", None)

        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            plan = serializer.save(user=request.user)

            if workout_days_data:
                for day_idx, day_data in enumerate(workout_days_data):
                    day_payload = dict(day_data)
                    exercises_in_day = day_payload.pop("exercises", [])
                    workout_day = WorkoutDay.objects.create(
                        plan=plan, order=day_idx, **day_payload
                    )
                    for ex_idx, exercise_data in enumerate(exercises_in_day):
                        Exercise.objects.create(
                            workout_day=workout_day, order=ex_idx, **exercise_data
                        )
            elif exercises_data:
                for ex_idx, exercise_data in enumerate(exercises_data):
                    Exercise.objects.create(plan=plan, order=ex_idx, **exercise_data)

        headers = self.get_success_headers(serializer.data)
        return Response(
            serializer.data, status=status.HTTP_201_CREATED, headers=headers
        )

    def update(self, request, *args, **kwargs):
        """Update a workout plan"""
        instance = self.get_object()
        data = request.data.copy()

        # Handle workoutDays or exercises
        workout_days_data = data.pop("workoutDays", None) or data.pop(
            "workout_days", None
        )
        exercises_data = data.pop("exercises", None)

        serializer = self.get_serializer(instance, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        # Update workout days if provided
        if workout_days_data is not None:
            # Delete existing workout days and exercises
            for day in instance.workout_days.all():
                day.exercises.all().delete()
            instance.workout_days.all().delete()
            instance.legacy_exercises.all().delete()

            # Create new workout days
            for day_idx, day_data in enumerate(workout_days_data):
                exercises_in_day = day_data.pop("exercises", [])
                workout_day = WorkoutDay.objects.create(
                    plan=instance, order=day_idx, **day_data
                )
                for ex_idx, exercise_data in enumerate(exercises_in_day):
                    Exercise.objects.create(
                        workout_day=workout_day, order=ex_idx, **exercise_data
                    )

        # Update legacy exercises if provided
        elif exercises_data is not None:
            # Delete existing workout days and exercises
            for day in instance.workout_days.all():
                day.exercises.all().delete()
            instance.workout_days.all().delete()
            instance.legacy_exercises.all().delete()

            # Create new legacy exercises
            for ex_idx, exercise_data in enumerate(exercises_data):
                Exercise.objects.create(plan=instance, order=ex_idx, **exercise_data)

        return Response(serializer.data)
