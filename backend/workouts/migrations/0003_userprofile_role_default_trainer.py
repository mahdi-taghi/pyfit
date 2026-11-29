from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('workouts', '0002_userprofile'),
    ]

    operations = [
        migrations.AlterField(
            model_name='userprofile',
            name='role',
            field=models.CharField(choices=[('coach', 'Coach'), ('trainer', 'Trainer'), ('user', 'Regular User')], default='trainer', max_length=20),
        ),
    ]
