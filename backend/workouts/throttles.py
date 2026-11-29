from rest_framework.throttling import AnonRateThrottle, UserRateThrottle


class AuthAnonRateThrottle(AnonRateThrottle):
    """Stricter limits for login, register, and verification endpoints."""

    scope = "auth"


class BurstAnonRateThrottle(AnonRateThrottle):
    """General anonymous burst protection."""

    scope = "burst"


class BurstUserRateThrottle(UserRateThrottle):
    """General authenticated burst protection."""

    scope = "burst_user"
