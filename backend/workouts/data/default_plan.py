"""Illustrative starter plan with no recorded workout history."""

from ..models import Exercise, WorkoutDay, WorkoutPlan

DEFAULT_PLAN_META = {
    "name": "Two-Day Starter",
    "title": "A sample plan to try the workout tracker",
    "duration_days": 2,
}

WORKOUT_DAYS_DATA = [
    {
        "name": "Session A",
        "exercises": [
            {"name": "Box Squat", "sets": 2, "reps": 8},
            {"name": "Band Row", "sets": 2, "reps": 10},
        ],
    },
    {
        "name": "Session B",
        "exercises": [
            {"name": "Step-up", "sets": 2, "reps": 8},
            {"name": "Wall Push-up", "sets": 2, "reps": 10},
        ],
    },
]


def ensure_default_plan(user) -> None:
    if WorkoutPlan.objects.filter(user=user).exists():
        return

    plan = WorkoutPlan.objects.create(user=user, **DEFAULT_PLAN_META)
    for day_idx, day_data in enumerate(WORKOUT_DAYS_DATA):
        day_payload = dict(day_data)
        exercises_in_day = day_payload.pop("exercises", [])
        workout_day = WorkoutDay.objects.create(plan=plan, order=day_idx, **day_payload)
        for ex_idx, exercise_data in enumerate(exercises_in_day):
            Exercise.objects.create(workout_day=workout_day, order=ex_idx, **exercise_data)
