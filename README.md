# Pyfit

Pyfit is a mobile-first workout planner and training log. Build a routine, take it to the gym, and compare completed sets across sessions. Install the web app from a supported browser for quick access between sets.

**[Try the live demo](https://pyfit.mahditaghi.ir)**

## From plan to progress

1. **Build a plan.** Choose training days, exercises, rep targets and rest times. The optional AI planner turns a training profile into a draft you can review and edit before saving.
2. **Log a session.** Open a training day and record the reps and weight you actually lifted for each set.
3. **Review your history.** Revisit a session or open the analysis view to see how your training has changed over time.

The demo uses email verification. New accounts receive a starter plan. AI generation is subject to account quotas and provider availability. Image and text imports are currently disabled on the demo.

## Run locally

You need Docker Compose and Python 3 to generate local secrets. From the repository root, run this once for a new checkout.

```sh
python3 - <<'PY'
from pathlib import Path
from secrets import token_urlsafe

settings = Path(".env.example").read_text()
for name in ("DJANGO_SECRET_KEY", "DJANGO_DB_PASSWORD"):
    settings = settings.replace(f"{name}=\n", f"{name}={token_urlsafe(48)}\n")
with open(".env", "x") as file:
    file.write(settings)
PY
docker compose up --build -d
```

Open [localhost:3000](http://localhost:3000) and register. The local mail backend writes the verification link to the backend log. Open the link to activate the account.

```sh
docker compose logs backend
```

PostgreSQL stores training data in a named Docker volume. To stop the app and keep your sessions, run `docker compose down`.

## AI configuration

Manual planning and workout logging work with the default settings. To enable AI planning, set `OPENAI_API_KEY` in your local `.env`, choose a model available to your account with `AI_WORKOUT_MODEL`, and run `docker compose up -d backend`. For an OpenAI-compatible provider, also set `OPENAI_BASE_URL`. Pyfit sends the training profile to the configured provider when a user requests a plan.

The repository also includes a Linux deployment option for a locally authenticated Codex CLI. The Django backend talks to a worker over a private Unix socket. The worker runs outside the web container and systemd holds the listener across worker restarts. The files in `ops/` assume a dedicated `pyfit-ai` account, Codex installed at `/usr/local/bin/codex`, and a successful `codex login` under that account. Place `ops/codex_worker.py` and `backend/createWorkout/src/workout_prompt.py` together in `/opt/pyfit-codex/`, install both systemd units, and enable `pyfit-codex.socket` before starting Compose with the `ops/compose.codex.yml` override. Only the socket directory is mounted in the backend container.

## Code map

| Path | Responsibility |
| --- | --- |
| `frontend/src/app/` | Next.js screens for authentication, plans, active workouts, history and analysis |
| `backend/workouts/` | Django REST API, session authentication, email verification, workout records and quotas |
| `backend/createWorkout/` | Training-profile validation, AI generation and plan normalization |
| `ops/` | Optional socket-activated Codex worker for Linux |

## Run the backend tests

With the local stack running, use SQLite for an isolated test database.

```sh
docker compose exec -e DJANGO_DB_ENGINE=django.db.backends.sqlite3 backend python manage.py test workouts.tests createWorkout
```
