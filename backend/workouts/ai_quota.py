from dataclasses import dataclass

from django.db import transaction
from django.db.models import F

from .models import AIRequestUsage, DEFAULT_AI_QUOTAS, UserProfile


@dataclass(frozen=True)
class AIQuotaState:
    section: str
    limit: int
    used: int

    @property
    def remaining(self) -> int:
        return max(0, self.limit - self.used)

    @property
    def allowed(self) -> bool:
        return self.used < self.limit

    def as_dict(self) -> dict:
        return {
            "section": self.section,
            "limit": self.limit,
            "used": self.used,
            "remaining": self.remaining,
            "allowed": self.allowed,
        }


class AIQuotaExceeded(Exception):
    def __init__(self, state: AIQuotaState):
        self.state = state
        super().__init__("AI request quota exceeded.")


def normalize_ai_quotas(raw_quotas: dict | None) -> dict:
    normalized = {**DEFAULT_AI_QUOTAS}
    for section, default_limit in DEFAULT_AI_QUOTAS.items():
        raw_limit = (raw_quotas or {}).get(section, default_limit)
        try:
            normalized[section] = max(0, int(raw_limit))
        except (TypeError, ValueError):
            normalized[section] = default_limit
    return normalized


def get_user_ai_quota_state(user, section: str) -> AIQuotaState:
    profile, _ = UserProfile.objects.get_or_create(user=user)
    quotas = normalize_ai_quotas(profile.ai_quotas)
    if profile.ai_quotas != quotas:
        profile.ai_quotas = quotas
        profile.save(update_fields=["ai_quotas", "updated_at"])

    usage, _ = AIRequestUsage.objects.get_or_create(user=user, section=section)
    return AIQuotaState(section=section, limit=quotas.get(section, 0), used=usage.used)


def consume_user_ai_quota(user, section: str) -> AIQuotaState:
    with transaction.atomic():
        profile, _ = UserProfile.objects.select_for_update().get_or_create(user=user)
        quotas = normalize_ai_quotas(profile.ai_quotas)
        if profile.ai_quotas != quotas:
            profile.ai_quotas = quotas
            profile.save(update_fields=["ai_quotas", "updated_at"])

        usage, _ = (
            AIRequestUsage.objects.select_for_update()
            .get_or_create(user=user, section=section)
        )
        state = AIQuotaState(section=section, limit=quotas.get(section, 0), used=usage.used)
        if not state.allowed:
            raise AIQuotaExceeded(state)

        usage.used += 1
        usage.save(update_fields=["used", "updated_at"])
        return AIQuotaState(section=section, limit=state.limit, used=usage.used)


def release_user_ai_quota(user, section: str) -> None:
    AIRequestUsage.objects.filter(user=user, section=section, used__gt=0).update(used=F("used") - 1)


def ai_quota_error_response(state: AIQuotaState) -> dict:
    return {
        "error": "AI request quota exceeded for this section.",
        "quota": state.as_dict(),
    }
