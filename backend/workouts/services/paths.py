from pathlib import Path

from django.conf import settings


def get_project_root() -> Path:
    return Path(getattr(settings, "PROJECT_ROOT", settings.BASE_DIR.parent)).resolve()


def resolve_project_file_path(path_str: str) -> Path:
    """Resolve and validate a file path inside the project directory."""
    raw = Path(path_str.strip())
    project_root = get_project_root()

    if raw.is_absolute():
        resolved = raw.resolve()
    else:
        resolved = (project_root / raw).resolve()
        if not resolved.exists():
            resolved = (settings.BASE_DIR / raw).resolve()

    if not resolved.exists():
        raise FileNotFoundError(f"File not found: {path_str}")

    if not resolved.is_file():
        raise ValueError(f"Path is not a file: {path_str}")

    try:
        resolved.relative_to(project_root)
    except ValueError as exc:
        raise ValueError(
            f"Path must be inside the project directory ({project_root})"
        ) from exc

    return resolved
