class WorkoutAIError(Exception):
    """Base error for AI workout generation."""


class WorkoutAIConfigError(WorkoutAIError):
    """Missing or invalid AI provider configuration."""


class WorkoutAIProviderError(WorkoutAIError):
    """Upstream LLM provider failure (timeout, quota, etc.)."""


class WorkoutAIJSONError(WorkoutAIError):
    """LLM returned text that could not be parsed as JSON."""
