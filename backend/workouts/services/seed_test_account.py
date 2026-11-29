import datetime
import random
from dataclasses import dataclass
from django.contrib.auth import get_user_model
from django.utils import timezone
from workouts.models import (
    Exercise,
    ExerciseRecord,
    SetRecord,
    UserProfile,
    WorkoutDay,
    WorkoutPlan,
    WorkoutSession,
)

User = get_user_model()


@dataclass
class SeedTestResult:
    user_email: str
    username: str
    plans_count: int
    sessions_count: int
    total_sets_count: int


def get_or_create_test_user(
    email: str = "test@example.com",
    username: str = "test",
    password: str | None = None,
    role: str = "trainer",
) -> User:
    """Ensure test user exists, is active, has email verified, and has valid password."""
    user = User.objects.filter(email__iexact=email).first()
    if not user:
        user = User.objects.filter(username__iexact=username).first()

    if not user:
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
        )
    else:
        if password:
            user.set_password(password)
        user.is_active = True
        user.save()

    # Ensure profile
    profile, _ = UserProfile.objects.get_or_create(user=user)
    profile.role = role
    profile.is_email_verified = True
    profile.ai_quotas = {
        "workout_plan": 100,
        "ocr_landingai": 100,
        "ocr_llm": 100,
        "text_plan": 100,
    }
    profile.save()

    return user


def create_sample_plans(user: User) -> list[WorkoutPlan]:
    """Populate a local example account with fictional plan templates."""
    examples = [
        ("Gym Basics", ["Goblet Squat", "Seated Row"], 5.0),
        ("Resistance Bands", ["Band Row", "Band Pull-Apart"], 0.0),
        ("Bodyweight Circuit", ["Step-up", "Wall Push-up"], 0.0),
    ]
    plans = []
    for name, movements, weight in examples:
        plan = WorkoutPlan.objects.create(
            user=user, name=name, title="Sample training session", duration_days=1
        )
        day = WorkoutDay.objects.create(plan=plan, name="Practice", order=0)
        for order, movement in enumerate(movements):
            Exercise.objects.create(
                workout_day=day, name=movement, sets=2, reps=8,
                weight=weight, rest_seconds=60, order=order,
            )
        plans.append(plan)
    return plans


def seed_plan_sessions(
    user: User,
    plan: WorkoutPlan,
    days_ago_list: list[int],
) -> int:
    """Create sessions for a specific plan across given day offsets in English."""
    now = timezone.now()
    workout_days = list(plan.workout_days.prefetch_related("exercises").all())
    if not workout_days:
        return 0

    notes_pool = [
        "Great session with high focus. Excellent muscle pump.",
        "High energy throughout. Increased weight on the final set.",
        "Strict form and controlled tempo. Rest periods timed accurately.",
        "Heavy and intense workout. Felt strong and in control of target muscles.",
        "Slight fatigue on the last set, but completed all target reps.",
        "New personal best reached today. Excellent recovery from previous session.",
        "Focused on eccentric phase and peak contraction.",
        "Morning workout felt great and refreshing. Thorough warmup completed.",
    ]

    created_count = 0
    total_offsets = len(days_ago_list)

    for idx, days_ago in enumerate(sorted(days_ago_list, reverse=True)):
        day_model = workout_days[idx % len(workout_days)]
        session_date = (now - datetime.timedelta(days=days_ago)).date()

        hour = random.choice([16, 17, 18, 19])
        minute = random.randint(10, 45)
        start_time = timezone.make_aware(
            datetime.datetime.combine(session_date, datetime.time(hour, minute)),
            timezone.get_current_timezone(),
        )
        duration_minutes = random.randint(52, 68)
        end_time = start_time + datetime.timedelta(minutes=duration_minutes)

        note = random.choice(notes_pool)
        score = random.choice([8, 9, 10, 9, 10])

        session = WorkoutSession.objects.create(
            user=user,
            plan=plan,
            plan_name=plan.name,
            workout_day=day_model,
            workout_day_name=day_model.name,
            start_time=start_time,
            end_time=end_time,
            date=session_date,
            score=score,
            notes=note,
        )
        created_count += 1

        progress_ratio = idx / max(1, total_offsets - 1)

        for ex_order, template_ex in enumerate(day_model.exercises.all()):
            base_weight = template_ex.weight
            if base_weight > 0:
                progressive_weight = round(base_weight * (0.85 + 0.17 * progress_ratio), 1)
                if progressive_weight > 20:
                    progressive_weight = round(progressive_weight / 2.5) * 2.5
                else:
                    progressive_weight = round(progressive_weight / 0.5) * 0.5
            else:
                progressive_weight = 0.0

            ex_record = ExerciseRecord.objects.create(
                session=session,
                exercise_name=template_ex.name,
                target_sets=template_ex.sets,
                target_reps=template_ex.reps,
                target_weight=progressive_weight,
                target_rest_seconds=template_ex.rest_seconds,
                target_sets_range=template_ex.sets_range,
                target_reps_range=template_ex.reps_range,
                order=ex_order,
            )

            num_sets = template_ex.sets
            for set_idx in range(num_sets):
                reps = template_ex.reps
                if set_idx == num_sets - 1 and random.random() < 0.2:
                    reps = max(1, reps - 1)
                elif random.random() < 0.25:
                    reps = reps + 1

                set_weight = progressive_weight

                SetRecord.objects.create(
                    exercise_record=ex_record,
                    reps=reps,
                    weight=set_weight,
                    completed=True,
                    order=set_idx,
                )

    return created_count


def seed_all_workout_sessions(user: User, plans: list[WorkoutPlan], num_sessions: int = 34) -> int:
    """Seed comprehensive completed workout sessions across all available plans."""
    if not plans:
        return 0

    total_created = 0

    all_p1_offsets = [
        0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42
    ]
    all_p2_offsets = [1, 3, 5, 9, 15, 23, 31]
    all_p3_offsets = [7, 13, 21, 29, 37]

    if num_sessions < 34:
        p1_count = max(1, int(num_sessions * 0.65))
        p2_count = max(0, int(num_sessions * 0.20))
        p3_count = max(0, num_sessions - p1_count - p2_count)
        p1_offsets = all_p1_offsets[:p1_count]
        p2_offsets = all_p2_offsets[:p2_count]
        p3_offsets = all_p3_offsets[:p3_count]
    else:
        p1_offsets = all_p1_offsets
        p2_offsets = all_p2_offsets
        p3_offsets = all_p3_offsets

    total_created += seed_plan_sessions(user, plans[0], p1_offsets)

    if len(plans) > 1 and p2_offsets:
        total_created += seed_plan_sessions(user, plans[1], p2_offsets)

    if len(plans) > 2 and p3_offsets:
        total_created += seed_plan_sessions(user, plans[2], p3_offsets)

    return total_created


def seed_test_account(
    email: str = "test@example.com",
    username: str = "test",
    password: str | None = None,
    role: str = "trainer",
    reset_existing: bool = False,
    num_sessions: int = 34,
) -> SeedTestResult:
    """Main function to create or populate the test account with plans and workout data."""
    user = get_or_create_test_user(
        email=email,
        username=username,
        password=password,
        role=role,
    )

    if reset_existing:
        WorkoutSession.objects.filter(user=user).delete()
        WorkoutPlan.objects.filter(user=user).delete()

    existing_plans = WorkoutPlan.objects.filter(user=user)
    if not existing_plans.exists():
        plans = create_sample_plans(user)
    else:
        plans = list(existing_plans)

    existing_sessions = WorkoutSession.objects.filter(user=user)
    sessions_count = existing_sessions.count()

    if sessions_count == 0 and plans:
        sessions_count = seed_all_workout_sessions(user, plans, num_sessions=num_sessions)

    total_sets = SetRecord.objects.filter(exercise_record__session__user=user).count()

    return SeedTestResult(
        user_email=user.email,
        username=user.username,
        plans_count=WorkoutPlan.objects.filter(user=user).count(),
        sessions_count=WorkoutSession.objects.filter(user=user).count(),
        total_sets_count=total_sets,
    )
