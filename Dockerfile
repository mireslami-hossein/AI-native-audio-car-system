# Stage 1: Build React + Vite frontend
FROM hub.hamdocker.ir/node:22-alpine AS frontend-builder
WORKDIR /build
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/index.html frontend/tsconfig.json frontend/vite.config.ts ./
COPY frontend/src ./src
ENV VITE_API_BASE_URL=""
RUN npm run build

# Stage 2: Python 3.11 + FastAPI single-container runtime
FROM hub.hamdocker.ir/python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DB_PATH=/app/data/app.db \
    PROMPTS_DIR=/app/prompts \
    FRONTEND_DIST=/app/frontend/dist

WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/app ./app
COPY backend/scripts ./scripts
COPY prompts /app/prompts
COPY --from=frontend-builder /build/dist /app/frontend/dist

# Non-root user with writable /app/data (SQLite) and /app/prompts (new prompt versions)
RUN useradd -m -u 1000 appuser \
    && mkdir -p /app/data \
    && chown -R appuser:appuser /app/data /app/prompts
USER appuser

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]