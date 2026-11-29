from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("workouts", "0003_userprofile_role_default_trainer"),
    ]

    operations = [
        migrations.AddField(
            model_name="userprofile",
            name="is_email_verified",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="userprofile",
            name="email_verification_sent_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
