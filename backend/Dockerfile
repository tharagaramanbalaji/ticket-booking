FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1

WORKDIR /app

# Installed before the code is copied, so code changes do not reinstall packages.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY alembic.ini .
COPY migrations ./migrations
COPY app ./app

RUN useradd --no-create-home appuser
USER appuser

EXPOSE 8000

# exec lets the server receive Docker's stop signal directly.
CMD ["sh", "-c", "alembic upgrade head && python -m app.auth.seed_admin && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers"]
