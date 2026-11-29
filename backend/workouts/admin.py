from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.models import User
from django.urls import path
from django.utils.html import format_html
from .admin_views import import_backup_view
from .models import (
    AIRequestUsage, UserProfile, WorkoutPlan, WorkoutDay, Exercise,
    WorkoutSession, ExerciseRecord, SetRecord
)


class UserProfileInline(admin.StackedInline):
    """Inline admin for UserProfile"""
    model = UserProfile
    can_delete = False
    verbose_name_plural = 'Profile'
    fields = ('role', 'ai_quotas', 'created_at', 'updated_at')
    readonly_fields = ('created_at', 'updated_at')

    def formfield_for_choice_field(self, db_field, request, **kwargs):
        if db_field.name == 'role' and not request.user.is_superuser:
            kwargs['choices'] = [c for c in db_field.choices if c[0] != 'coach']
        return super().formfield_for_choice_field(db_field, request, **kwargs)


class CustomUserAdmin(BaseUserAdmin):
    """Custom User Admin with role management"""
    inlines = (UserProfileInline,)
    list_display = ('username', 'email', 'first_name', 'last_name', 'get_role', 'is_staff', 'date_joined')
    list_filter = ('is_staff', 'is_superuser', 'is_active', 'profile__role', 'date_joined')
    search_fields = ('username', 'email', 'first_name', 'last_name')

    def get_role(self, obj):
        """Display user role"""
        if hasattr(obj, 'profile'):
            role = obj.profile.get_role_display()
            colors = {
                'Coach': 'green',
                'Trainer': 'blue',
                'Regular User': 'gray'
            }
            color = colors.get(role, 'gray')
            return format_html(
                '<span style="color: {}; font-weight: bold;">{}</span>',
                color,
                role
            )
        return 'No role'
    get_role.short_description = 'Role'
    get_role.admin_order_field = 'profile__role'


# Unregister the default User admin and register our custom one
admin.site.unregister(User)
admin.site.register(User, CustomUserAdmin)


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    """Admin for UserProfile"""
    list_display = ('user', 'role', 'created_at', 'updated_at')
    list_filter = ('role', 'created_at')
    search_fields = ('user__username', 'user__email', 'user__first_name', 'user__last_name')
    readonly_fields = ('created_at', 'updated_at')
    fields = ('user', 'role', 'ai_quotas', 'created_at', 'updated_at')

    def formfield_for_choice_field(self, db_field, request, **kwargs):
        if db_field.name == 'role' and not request.user.is_superuser:
            kwargs['choices'] = [c for c in db_field.choices if c[0] != 'coach']
        return super().formfield_for_choice_field(db_field, request, **kwargs)


@admin.register(AIRequestUsage)
class AIRequestUsageAdmin(admin.ModelAdmin):
    list_display = ['user', 'section', 'used', 'updated_at']
    list_filter = ['section', 'updated_at']
    search_fields = ['user__username', 'user__email']


@admin.register(WorkoutPlan)
class WorkoutPlanAdmin(admin.ModelAdmin):
    list_display = ['name', 'user', 'created_at']
    list_filter = ['created_at']
    search_fields = ['name', 'user__username']
    change_list_template = 'admin/workouts/workoutplan/change_list.html'

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path(
                'import-backup/',
                self.admin_site.admin_view(import_backup_view),
                name='workouts_workoutplan_import_backup',
            ),
        ]
        return custom_urls + urls


@admin.register(WorkoutDay)
class WorkoutDayAdmin(admin.ModelAdmin):
    list_display = ['name', 'plan', 'order']
    list_filter = ['plan']
    search_fields = ['name', 'plan__name']


@admin.register(Exercise)
class ExerciseAdmin(admin.ModelAdmin):
    list_display = ['name', 'sets', 'reps', 'weight', 'workout_day', 'plan']
    list_filter = ['workout_day', 'plan']
    search_fields = ['name']


@admin.register(WorkoutSession)
class WorkoutSessionAdmin(admin.ModelAdmin):
    list_display = ['plan_name', 'user', 'start_time', 'end_time', 'score']
    list_filter = ['start_time', 'end_time']
    search_fields = ['plan_name', 'user__username']


@admin.register(ExerciseRecord)
class ExerciseRecordAdmin(admin.ModelAdmin):
    list_display = ['exercise_name', 'session', 'order']
    list_filter = ['session']
    search_fields = ['exercise_name']


@admin.register(SetRecord)
class SetRecordAdmin(admin.ModelAdmin):
    list_display = ['exercise_record', 'reps', 'weight', 'completed', 'order']
    list_filter = ['completed', 'exercise_record__session']
    search_fields = ['exercise_record__exercise_name']
