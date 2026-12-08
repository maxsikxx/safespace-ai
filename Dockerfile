FROM node:22-alpine AS frontend
WORKDIR /app
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ENV NODE_OPTIONS="--max-old-space-size=1536"
RUN npm run build

FROM python:3.12-slim AS build
WORKDIR /build
COPY backend/requirements.txt ./
RUN python -m venv /opt/venv && /opt/venv/bin/pip install --no-cache-dir --upgrade pip==26.3 && /opt/venv/bin/pip install --no-cache-dir -r requirements.txt

FROM python:3.12-slim
ENV PATH="/opt/venv/bin:$PATH" PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 STATIC_DIR=/app/static
RUN groupadd -g 10001 app && useradd -u 10001 -g app -M app
WORKDIR /app
COPY --from=build /opt/venv /opt/venv
COPY --chown=app:app backend/app ./app
COPY --chown=app:app backend/migrations ./migrations
COPY --chown=app:app backend/alembic.ini ./
COPY --from=frontend --chown=app:app /app/dist ./static
USER app
EXPOSE 8080
CMD ["python", "-m", "app.run"]
