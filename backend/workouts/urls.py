from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    WorkoutPlanViewSet,
    WorkoutSessionViewSet,
    login_view,
    logout_view,
    current_user_view,
    csrf_token_view,
    register_view,
    resend_verification_email_view,
    ocr_plan_view,
    ocr_plan_llm_view,
    text_plan_view,
    ai_quota_status_view,
    exercise_suggestions_view,
    admin_list_users,
    admin_create_user,
    admin_user_detail,
    admin_check_permission,
    health_check_view,
)
from .views import verify_email_view

router = DefaultRouter()
router.register(r"plans", WorkoutPlanViewSet, basename="workoutplan")
router.register(r"sessions", WorkoutSessionViewSet, basename="workoutsession")

@csrf_exempt
def import_unavailable(request):
    return JsonResponse({"error": "Plan import is temporarily unavailable."}, status=503)


urlpatterns = [
    path("plans/ocr/", ocr_plan_view if settings.PYFIT_IMPORT_ENABLED else import_unavailable, name="ocr-plan"),
    path("plans/ocr-llm/", ocr_plan_llm_view if settings.PYFIT_IMPORT_ENABLED else import_unavailable, name="ocr-plan-llm"),
    path("plans/text/", text_plan_view if settings.PYFIT_IMPORT_ENABLED else import_unavailable, name="text-plan"),
    path("ai/quotas/", ai_quota_status_view, name="ai-quota-status"),
    path("", include(router.urls)),
    path("health/", health_check_view, name="health-check"),
    path("auth/csrf/", csrf_token_view, name="csrf-token"),
    path("auth/register/", register_view, name="register"),
    path("auth/login/", login_view, name="login"),
    path("auth/logout/", logout_view, name="logout"),
    path("auth/me/", current_user_view, name="current-user"),
    path(
        "exercises/suggestions/", exercise_suggestions_view, name="exercise-suggestions"
    ),
    path(
        "auth/resend-verification/",
        resend_verification_email_view,
        name="resend-verification",
    ),
    path("auth/verify-email/", verify_email_view, name="verify-email"),
    # Admin endpoints
    path("admin/check/", admin_check_permission, name="admin-check"),
    path("admin/users/", admin_list_users, name="admin-list-users"),
    path("admin/users/create/", admin_create_user, name="admin-create-user"),
    path("admin/users/<int:user_id>/", admin_user_detail, name="admin-user-detail"),
]
