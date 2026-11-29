from rest_framework import serializers


class WorkoutGenerationRequestSerializer(serializers.Serializer):
    age = serializers.IntegerField(min_value=10, max_value=100)
    gender = serializers.ChoiceField(choices=["male", "female"])
    height = serializers.FloatField(min_value=100, max_value=250)
    weight = serializers.FloatField(min_value=30, max_value=300)
    goal = serializers.ChoiceField(
        choices=["hypertrophy", "strength", "fat_loss", "general_health", "endurance"]
    )
    experience = serializers.ChoiceField(
        choices=["beginner", "intermediate", "advanced"]
    )
    training_days = serializers.IntegerField(min_value=2, max_value=7)
    currently_training = serializers.BooleanField(required=False, default=False)
    current_program = serializers.CharField(
        max_length=2000, required=False, allow_blank=True, allow_null=True, default=""
    )
    notes = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")


class AIExerciseSerializer(serializers.Serializer):
    name = serializers.CharField()
    sets = serializers.IntegerField(min_value=1, max_value=6)
    reps = serializers.IntegerField(min_value=1, max_value=30)
    weight = serializers.FloatField(default=0)
    rest_seconds = serializers.IntegerField(min_value=30, max_value=300)
    sets_range = serializers.CharField()
    reps_range = serializers.CharField()


class AIWorkoutDaySerializer(serializers.Serializer):
    name = serializers.CharField()
    exercises = AIExerciseSerializer(many=True)


class AIWorkoutPlanSerializer(serializers.Serializer):
    name = serializers.CharField()
    title = serializers.CharField(allow_blank=True, required=False, default="")
    duration_days = serializers.IntegerField(min_value=1, max_value=7)
    workoutDays = AIWorkoutDaySerializer(many=True)
    notes = serializers.ListField(
        child=serializers.CharField(), required=False, default=list
    )

    def validate(self, attrs):
        training_days = self.context.get("training_days")
        if training_days is None:
            return attrs

        days = attrs.get("workoutDays") or []
        duration = attrs.get("duration_days")

        if len(days) != training_days:
            raise serializers.ValidationError(
                {
                    "workoutDays": (
                        f"Expected {training_days} workout days, got {len(days)}."
                    )
                }
            )
        if duration != training_days:
            raise serializers.ValidationError(
                {
                    "duration_days": (
                        f"duration_days must equal training_days ({training_days})."
                    )
                }
            )
        return attrs
