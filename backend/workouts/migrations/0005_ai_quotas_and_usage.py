from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


def seed_default_ai_quotas(apps, schema_editor):
    UserProfile = apps.get_model("workouts", "UserProfile")
    default_quotas = {
        "workout_plan": 1,
        "ocr_landingai": 1,
        "ocr_llm": 1,
        "text_plan": 1,
    }
    for profile in UserProfile.objects.all():
        quotas = profile.ai_quotas or {}
        profile.ai_quotas = {**default_quotas, **quotas}
        profile.save(update_fields=["ai_quotas"])


class Migration(migrations.Migration):

    dependencies = [
        ("workouts", "0004_userprofile_email_verification"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="userprofile",
            name="ai_quotas",
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.CreateModel(
            name="AIRequestUsage",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "section",
                    models.CharField(
                        choices=[
                            ("workout_plan", "Workout plan generator"),
                            ("ocr_landingai", "LandingAI import OCR"),
                            ("ocr_llm", "AI vision import"),
                            ("text_plan", "AI text import"),
                        ],
                        max_length=50,
                    ),
                ),
                ("used", models.PositiveIntegerField(default=0)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="ai_usages",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["user_id", "section"],
                "unique_together": {("user", "section")},
            },
        ),
        migrations.RunPython(seed_default_ai_quotas, migrations.RunPython.noop),
    ]
