"""Workouts API views split by domain."""

from .auth import (
    verify_email_view,
    send_verification_email,
    resend_verification_email_view,
    login_view,
    logout_view,
    csrf_token_view,
    register_view,
    current_user_view,
)
from .misc import exercise_suggestions_view, ai_quota_status_view, health_check_view
from .plans import WorkoutPlanViewSet
from .sessions import WorkoutSessionViewSet
from .ocr import ocr_plan_view, ocr_plan_llm_view, text_plan_view
from .admin import (
    admin_list_users,
    admin_create_user,
    admin_user_detail,
    admin_check_permission,
)

__all__ = [
    "verify_email_view",
    "send_verification_email",
    "resend_verification_email_view",
    "login_view",
    "logout_view",
    "csrf_token_view",
    "register_view",
    "current_user_view",
    "exercise_suggestions_view",
    "ai_quota_status_view",
    "health_check_view",
    "WorkoutPlanViewSet",
    "WorkoutSessionViewSet",
    "ocr_plan_view",
    "ocr_plan_llm_view",
    "text_plan_view",
    "admin_list_users",
    "admin_create_user",
    "admin_user_detail",
    "admin_check_permission",
]
