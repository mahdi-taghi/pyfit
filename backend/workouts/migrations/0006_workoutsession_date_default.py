# Generated migration for date field default fix

from django.db import migrations, models
import django.utils.timezone


class Migration(migrations.Migration):

    dependencies = [
        ("workouts", "0005_ai_quotas_and_usage"),
    ]

    operations = [
        migrations.AlterField(
            model_name="workoutsession",
            name="date",
            field=models.DateField(default=django.utils.timezone.localdate),
        ),
    ]
