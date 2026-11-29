from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone
from django.db.models.signals import post_save
from django.dispatch import receiver
import uuid


DEFAULT_AI_QUOTAS = {
    "workout_plan": 1,
    "ocr_landingai": 1,
    "ocr_llm": 1,
    "text_plan": 1,
}


class UserProfile(models.Model):
    """Extended user profile with role information"""

    ROLE_CHOICES = [
        ("coach", "Coach"),
        ("trainer", "Trainer"),
        ("user", "Regular User"),
    ]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default="trainer")
    ai_quotas = models.JSONField(default=dict, blank=True)

    is_email_verified = models.BooleanField(default=False)
    email_verification_sent_at = models.DateTimeField(blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user.username} - {self.get_role_display()}"

    @property
    def is_coach(self):
        return self.role == "coach"

    @property
    def is_trainer(self):
        return self.role == "trainer"

    def get_ai_quota(self, section: str) -> int:
        quotas = self.ai_quotas or {}
        raw_limit = quotas.get(section, DEFAULT_AI_QUOTAS.get(section, 0))
        try:
            return max(0, int(raw_limit))
        except (TypeError, ValueError):
            return DEFAULT_AI_QUOTAS.get(section, 0)

    def set_ai_quota(self, section: str, limit: int) -> None:
        quotas = {**DEFAULT_AI_QUOTAS, **(self.ai_quotas or {})}
        quotas[section] = max(0, int(limit))
        self.ai_quotas = quotas


class AIRequestUsage(models.Model):
    """Tracks how many AI requests each user has used per AI section."""

    SECTION_CHOICES = [
        ("workout_plan", "Workout plan generator"),
        ("ocr_landingai", "LandingAI import OCR"),
        ("ocr_llm", "AI vision import"),
        ("text_plan", "AI text import"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="ai_usages")
    section = models.CharField(max_length=50, choices=SECTION_CHOICES)
    used = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ["user", "section"]
        ordering = ["user_id", "section"]

    def __str__(self):
        return f"{self.user.username} - {self.section}: {self.used}"


@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    """Automatically create a profile when a user is created"""
    if created:
        UserProfile.objects.get_or_create(user=instance)


@receiver(post_save, sender=User)
def save_user_profile(sender, instance, **kwargs):
    """Save the profile when user is saved"""
    if hasattr(instance, "profile"):
        instance.profile.save()


class WorkoutPlan(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="workout_plans"
    )
    name = models.CharField(max_length=255)
    title = models.CharField(max_length=255, blank=True, null=True)
    duration_days = models.IntegerField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.user.username})"


class WorkoutDay(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    plan = models.ForeignKey(
        WorkoutPlan, on_delete=models.CASCADE, related_name="workout_days"
    )
    name = models.CharField(max_length=255)
    order = models.IntegerField(default=0)

    class Meta:
        ordering = ["order", "name"]
        unique_together = ["plan", "order"]

    def __str__(self):
        return f"{self.plan.name} - {self.name}"


class Exercise(models.Model):
    """Template exercise for workout plans"""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workout_day = models.ForeignKey(
        WorkoutDay,
        on_delete=models.CASCADE,
        related_name="exercises",
        blank=True,
        null=True,
    )
    plan = models.ForeignKey(
        WorkoutPlan,
        on_delete=models.CASCADE,
        related_name="legacy_exercises",
        blank=True,
        null=True,
    )
    name = models.CharField(max_length=255)
    sets = models.IntegerField(default=1)
    reps = models.IntegerField(default=1)
    weight = models.FloatField(default=0.0)
    rest_seconds = models.IntegerField(blank=True, null=True)
    sets_range = models.CharField(max_length=50, blank=True, null=True)
    reps_range = models.CharField(max_length=50, blank=True, null=True)
    order = models.IntegerField(default=0)

    class Meta:
        ordering = ["order", "name"]

    def __str__(self):
        return f"{self.name} ({self.sets}x{self.reps})"


class WorkoutSession(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="workout_sessions"
    )
    plan = models.ForeignKey(
        WorkoutPlan, on_delete=models.CASCADE, related_name="sessions"
    )
    plan_name = models.CharField(max_length=255)
    workout_day = models.ForeignKey(
        WorkoutDay, on_delete=models.SET_NULL, blank=True, null=True
    )
    workout_day_name = models.CharField(max_length=255, blank=True, null=True)
    start_time = models.DateTimeField(default=timezone.now)
    end_time = models.DateTimeField(blank=True, null=True)
    date = models.DateField(default=timezone.localdate)
    notes = models.TextField(blank=True, null=True)
    score = models.IntegerField(blank=True, null=True)

    class Meta:
        ordering = ["-start_time"]

    def __str__(self):
        status = "Active" if not self.end_time else "Completed"
        return f"{self.plan_name} - {status} ({self.user.username})"


class ExerciseRecord(models.Model):
    """Exercise performed in a workout session"""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    session = models.ForeignKey(
        WorkoutSession, on_delete=models.CASCADE, related_name="exercises"
    )
    exercise_name = models.CharField(max_length=255)
    target_sets = models.IntegerField(blank=True, null=True)
    target_reps = models.IntegerField(blank=True, null=True)
    target_weight = models.FloatField(blank=True, null=True)
    target_rest_seconds = models.IntegerField(blank=True, null=True)
    target_sets_range = models.CharField(max_length=50, blank=True, null=True)
    target_reps_range = models.CharField(max_length=50, blank=True, null=True)
    note = models.TextField(blank=True, null=True)
    order = models.IntegerField(default=0)

    class Meta:
        ordering = ["order", "exercise_name"]

    def __str__(self):
        return f"{self.exercise_name} ({self.session.plan_name})"


class SetRecord(models.Model):
    """Individual set performed in an exercise"""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    exercise_record = models.ForeignKey(
        ExerciseRecord, on_delete=models.CASCADE, related_name="sets"
    )
    reps = models.IntegerField(default=0)
    weight = models.FloatField(default=0.0)
    completed = models.BooleanField(default=False)
    order = models.IntegerField(default=0)

    class Meta:
        ordering = ["order"]

    def __str__(self):
        return f"{self.reps} reps @ {self.weight}kg ({'✓' if self.completed else '○'})"
