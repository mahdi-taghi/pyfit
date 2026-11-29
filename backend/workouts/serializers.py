from rest_framework import serializers
from django.contrib.auth.models import User
from .models import (
    AIRequestUsage, DEFAULT_AI_QUOTAS, UserProfile, WorkoutPlan, WorkoutDay, Exercise,
    WorkoutSession, ExerciseRecord, SetRecord
)


class SetRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = SetRecord
        fields = ['id', 'reps', 'weight', 'completed', 'order']
        read_only_fields = ['id']


class ExerciseRecordSerializer(serializers.ModelSerializer):
    sets = SetRecordSerializer(many=True, required=False)
    exerciseName = serializers.CharField(source='exercise_name', required=False)

    class Meta:
        model = ExerciseRecord
        fields = [
            'id', 'exercise_name', 'exerciseName', 'sets', 'target_sets', 'target_reps',
            'target_weight', 'target_rest_seconds', 'target_sets_range',
            'target_reps_range', 'note', 'order'
        ]
        read_only_fields = ['id']

    def to_internal_value(self, data):
        # Handle both exerciseName (frontend) and exercise_name (backend)
        if 'exerciseName' in data and 'exercise_name' not in data:
            data['exercise_name'] = data.pop('exerciseName')
        # Map camelCase goal fields coming from the frontend to snake_case
        field_mapping = {
            'targetSets': 'target_sets',
            'targetReps': 'target_reps',
            'targetWeight': 'target_weight',
            'targetRestSeconds': 'target_rest_seconds',
            'targetSetsRange': 'target_sets_range',
            'targetRepsRange': 'target_reps_range',
        }
        for new_key, old_key in field_mapping.items():
            if new_key in data and old_key not in data:
                data[old_key] = data.pop(new_key)
        return super().to_internal_value(data)

    def to_representation(self, instance):
        """Convert to frontend format (camelCase)"""
        data = super().to_representation(instance)
        # Convert snake_case fields exposed to the frontend
        field_mapping = {
            'exercise_name': 'exerciseName',
            'target_sets': 'targetSets',
            'target_reps': 'targetReps',
            'target_weight': 'targetWeight',
            'target_rest_seconds': 'targetRestSeconds',
            'target_sets_range': 'targetSetsRange',
            'target_reps_range': 'targetRepsRange',
        }
        for old_key, new_key in field_mapping.items():
            if old_key in data:
                data[new_key] = data.pop(old_key)
        return data

    def create(self, validated_data):
        sets_data = validated_data.pop('sets', [])
        # Remove exerciseName if present (we use exercise_name)
        validated_data.pop('exerciseName', None)
        exercise_record = ExerciseRecord.objects.create(**validated_data)
        for idx, set_data in enumerate(sets_data):
            # Remove 'order' from set_data if present (we set it explicitly)
            set_data.pop('order', None)
            SetRecord.objects.create(exercise_record=exercise_record, order=idx, **set_data)
        return exercise_record

    def update(self, instance, validated_data):
        sets_data = validated_data.pop('sets', None)
        # Remove exerciseName if present (we use exercise_name)
        validated_data.pop('exerciseName', None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if sets_data is not None:
            # Delete existing sets
            instance.sets.all().delete()
            # Create new sets
            for idx, set_data in enumerate(sets_data):
                # Remove 'order' from set_data if present (we set it explicitly)
                set_data.pop('order', None)
                SetRecord.objects.create(exercise_record=instance, order=idx, **set_data)

        return instance


class ExerciseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Exercise
        fields = [
            'id', 'name', 'sets', 'reps', 'weight', 'rest_seconds',
            'sets_range', 'reps_range', 'order'
        ]
        read_only_fields = ['id']

    def to_representation(self, instance):
        """Convert snake_case fields to camelCase for frontend"""
        data = super().to_representation(instance)
        field_mapping = {
            'rest_seconds': 'restSeconds',
            'sets_range': 'setsRange',
            'reps_range': 'repsRange',
        }
        for old_key, new_key in field_mapping.items():
            if old_key in data:
                data[new_key] = data.pop(old_key)
        return data


class WorkoutDaySerializer(serializers.ModelSerializer):
    exercises = ExerciseSerializer(many=True, required=False)

    class Meta:
        model = WorkoutDay
        fields = ['id', 'name', 'exercises', 'order']
        read_only_fields = ['id']

    def create(self, validated_data):
        exercises_data = validated_data.pop('exercises', [])
        workout_day = WorkoutDay.objects.create(**validated_data)
        for idx, exercise_data in enumerate(exercises_data):
            Exercise.objects.create(workout_day=workout_day, order=idx, **exercise_data)
        return workout_day

    def update(self, instance, validated_data):
        exercises_data = validated_data.pop('exercises', None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if exercises_data is not None:
            # Delete existing exercises
            instance.exercises.all().delete()
            # Create new exercises
            for idx, exercise_data in enumerate(exercises_data):
                Exercise.objects.create(workout_day=instance, order=idx, **exercise_data)

        return instance


class WorkoutPlanSerializer(serializers.ModelSerializer):
    workout_days = WorkoutDaySerializer(many=True, required=False, read_only=True)
    legacy_exercises = ExerciseSerializer(many=True, required=False, read_only=True)

    class Meta:
        model = WorkoutPlan
        fields = [
            'id', 'name', 'title', 'duration_days', 'created_at',
            'workout_days', 'legacy_exercises'
        ]
        read_only_fields = ['id', 'created_at']

    def to_representation(self, instance):
        """Custom representation to match frontend format (camelCase)"""
        data = super().to_representation(instance)

        # Convert created_at to camelCase ISO string
        if 'created_at' in data:
            data['createdAt'] = instance.created_at.isoformat() if instance.created_at else None
            del data['created_at']

        # Convert duration_days to camelCase
        if 'duration_days' in data:
            data['durationDays'] = data.pop('duration_days')

        # If workout_days exist, use them; otherwise use legacy_exercises
        if instance.workout_days.exists():
            data['workoutDays'] = data.pop('workout_days', [])
            # Remove legacy_exercises if workout_days exist
            data.pop('legacy_exercises', None)
        else:
            data['exercises'] = data.pop('legacy_exercises', [])
            # Remove workout_days if legacy_exercises exist
            data.pop('workout_days', None)

        return data


class WorkoutSessionSerializer(serializers.ModelSerializer):
    exercises = ExerciseRecordSerializer(many=True, required=False)
    planId = serializers.UUIDField(source='plan.id', write_only=True, required=False)
    plan_id = serializers.UUIDField(source='plan.id', read_only=True)
    workoutDayId = serializers.UUIDField(source='workout_day.id', write_only=True, required=False, allow_null=True)
    workout_day_id = serializers.UUIDField(source='workout_day.id', read_only=True, allow_null=True)

    class Meta:
        model = WorkoutSession
        fields = [
            'id', 'planId', 'plan_id', 'plan_name', 'workoutDayId', 'workout_day_id', 'workout_day_name',
            'start_time', 'end_time', 'date', 'exercises', 'notes', 'score'
        ]
        read_only_fields = ['id', 'start_time', 'plan_id', 'workout_day_id']

    def to_representation(self, instance):
        """Convert to frontend camelCase format with ISO date strings."""
        data = super().to_representation(instance)
        field_mapping = {
            "plan_id": "planId",
            "plan_name": "planName",
            "workout_day_id": "workoutDayId",
            "workout_day_name": "workoutDayName",
            "start_time": "startTime",
            "end_time": "endTime",
        }
        for old_key, new_key in field_mapping.items():
            if old_key in data:
                value = data.pop(old_key)
                if old_key in {"start_time", "end_time"} and value is not None:
                    value = getattr(instance, old_key).isoformat()
                data[new_key] = value
        if data.get("date") and instance.date:
            data["date"] = instance.date.isoformat()
        return data

    def create(self, validated_data):
        exercises_data = validated_data.pop('exercises', [])

        # Handle planId - the field has source='plan.id' which doesn't work for creation
        # We need to convert planId to a plan object
        plan = None
        if 'plan' in validated_data:
            # If plan is already an object (set by view), use it
            plan = validated_data['plan']
        else:
            # Try to get planId from initial_data and convert to plan object
            from .models import WorkoutPlan
            plan_id = None
            if hasattr(self, 'initial_data') and 'planId' in self.initial_data:
                plan_id = self.initial_data['planId']
            elif 'planId' in validated_data:
                plan_id = validated_data.pop('planId')

            if plan_id:
                try:
                    plan = WorkoutPlan.objects.get(id=plan_id)
                    validated_data['plan'] = plan
                except WorkoutPlan.DoesNotExist:
                    raise serializers.ValidationError({'planId': 'Workout plan not found'})
            else:
                raise serializers.ValidationError({'planId': 'planId is required'})

        # Handle workoutDayId similarly
        if 'workout_day' not in validated_data:
            from .models import WorkoutDay
            workout_day_id = None
            if hasattr(self, 'initial_data') and 'workoutDayId' in self.initial_data:
                workout_day_id = self.initial_data['workoutDayId']
            elif 'workoutDayId' in validated_data:
                workout_day_id = validated_data.pop('workoutDayId')

            if workout_day_id:
                try:
                    workout_day = WorkoutDay.objects.get(id=workout_day_id)
                    validated_data['workout_day'] = workout_day
                except WorkoutDay.DoesNotExist:
                    pass  # workout_day is optional

        session = WorkoutSession.objects.create(**validated_data)

        # Create exercises and sets
        # exercises_data should already be validated and have correct field names (exercise_name, not exerciseName)
        for idx, exercise_data in enumerate(exercises_data):
            # Ensure exercise_name is set (convert from exerciseName if it somehow still exists)
            if 'exerciseName' in exercise_data and 'exercise_name' not in exercise_data:
                exercise_data['exercise_name'] = exercise_data.pop('exerciseName')

            # Remove exerciseName if it exists (shouldn't after validation, but just in case)
            exercise_data.pop('exerciseName', None)

            # Remove 'order' from exercise_data if present (we set it explicitly)
            exercise_data.pop('order', None)

            # Ensure session and order are set
            exercise_data['session'] = session
            exercise_data['order'] = idx

            # Get sets data
            sets_data = exercise_data.pop('sets', [])

            # Create exercise record - ensure exercise_name is present (required field)
            if 'exercise_name' not in exercise_data or not exercise_data['exercise_name']:
                raise serializers.ValidationError({'exercises': 'exercise_name is required for all exercises'})

            exercise_record = ExerciseRecord.objects.create(**exercise_data)

            # Create sets
            for set_idx, set_data in enumerate(sets_data):
                # Remove 'order' from set_data if present (we set it explicitly)
                set_data.pop('order', None)
                SetRecord.objects.create(
                    exercise_record=exercise_record,
                    order=set_idx,
                    **set_data
                )

        return session

    def update(self, instance, validated_data):
        exercises_data = validated_data.pop('exercises', None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if exercises_data is not None:
            # Delete existing exercises and sets
            for exercise in instance.exercises.all():
                exercise.sets.all().delete()
            instance.exercises.all().delete()
            # Create new exercises and sets
            for idx, exercise_data in enumerate(exercises_data):
                sets_data = exercise_data.pop('sets', [])
                # Remove 'order' from exercise_data if present (we set it explicitly)
                exercise_data.pop('order', None)
                exercise_record = ExerciseRecord.objects.create(
                    session=instance, order=idx, **exercise_data
                )
                for set_idx, set_data in enumerate(sets_data):
                    # Remove 'order' from set_data if present (we set it explicitly)
                    set_data.pop('order', None)
                    SetRecord.objects.create(
                        exercise_record=exercise_record, order=set_idx, **set_data
                    )

        return instance


class UserSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'role']
        read_only_fields = ['id']

    def get_role(self, obj):
        """Get user role from profile"""
        if hasattr(obj, 'profile'):
            return obj.profile.role
        return 'trainer'


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate_email(self, value):
        return value.strip().lower()


class AdminUserSerializer(serializers.ModelSerializer):
    """Serializer for admin user management"""
    role = serializers.SerializerMethodField()
    profile_id = serializers.SerializerMethodField()
    ai_quotas = serializers.SerializerMethodField()
    ai_usage = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name', 'role',
            'profile_id', 'ai_quotas', 'ai_usage', 'is_staff', 'is_active',
            'date_joined', 'last_login'
        ]
        read_only_fields = ['id', 'date_joined', 'last_login']

    def get_role(self, obj):
        """Get user role from profile"""
        if hasattr(obj, 'profile'):
            return obj.profile.role
        return 'trainer'

    def get_profile_id(self, obj):
        """Get profile ID"""
        if hasattr(obj, 'profile'):
            return obj.profile.id
        return None

    def get_ai_quotas(self, obj):
        if hasattr(obj, 'profile'):
            return {**DEFAULT_AI_QUOTAS, **(obj.profile.ai_quotas or {})}
        return DEFAULT_AI_QUOTAS

    def get_ai_usage(self, obj):
        usages = {
            usage.section: usage.used
            for usage in AIRequestUsage.objects.filter(user=obj)
        }
        return {section: usages.get(section, 0) for section in DEFAULT_AI_QUOTAS}


class CreateUserSerializer(serializers.Serializer):
    """Serializer for creating users via admin"""
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(required=False, allow_blank=True)
    last_name = serializers.CharField(required=False, allow_blank=True)
    role = serializers.ChoiceField(choices=['coach', 'trainer', 'user'], default='trainer')
    ai_quotas = serializers.DictField(
        child=serializers.IntegerField(min_value=0),
        required=False,
    )

    def validate_email(self, value):
        if value:
            return value.strip().lower()
        return value

    def validate_ai_quotas(self, value):
        return {
            section: int(value.get(section, DEFAULT_AI_QUOTAS[section]))
            for section in DEFAULT_AI_QUOTAS
        }


class RegisterSerializer(serializers.Serializer):
    """Serializer for public user registration"""
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    username = serializers.CharField(max_length=150, required=False, allow_blank=True)
    first_name = serializers.CharField(required=False, allow_blank=True)
    last_name = serializers.CharField(required=False, allow_blank=True)

    def validate_email(self, value):
        return value.strip().lower()
