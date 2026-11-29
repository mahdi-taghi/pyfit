#!/bin/sh
set -e

echo "Waiting for database..."
python <<'PY'
import os
import sys
import time

engine = os.environ.get("DJANGO_DB_ENGINE", "django.db.backends.postgresql")
if "postgresql" not in engine:
    sys.exit(0)

import django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.db import connection
from django.db.utils import OperationalError

for attempt in range(30):
    try:
        connection.ensure_connection()
        print("Database is ready.")
        break
    except OperationalError:
        print(f"Database not ready (attempt {attempt + 1}/30)...")
        time.sleep(2)
else:
    print("Database connection failed after 30 attempts.")
    sys.exit(1)
PY

python manage.py migrate --noinput
python manage.py collectstatic --noinput 2>/dev/null || true

if [ "${DJANGO_USE_GUNICORN:-true}" = "true" ]; then
  exec gunicorn config.wsgi:application -c gunicorn.conf.py
else
  exec python manage.py runserver 0.0.0.0:8000
fi
