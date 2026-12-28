# ====== Stage 1: Build React Frontend ======
FROM node:22-alpine AS frontend-builder
WORKDIR /frontend

ARG NPM_REGISTRY=https://registry.npmjs.org
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm config set registry "${NPM_REGISTRY}" && npm ci

COPY frontend/ ./
RUN npm run build

# ====== Stage 2: FastAPI Backend + Static SPA ======
FROM python:3.12-slim AS runtime
WORKDIR /app

ARG PIP_INDEX_URL=https://pypi.org/simple
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DATA_DIR=/app/data \
    STATIC_DIR=/app/static \
    PORT=7860

COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -i "${PIP_INDEX_URL}" -r requirements.txt

COPY backend/app ./app
COPY --from=frontend-builder /frontend/dist ./static

# Create non-root user (UID 1000) required by Hugging Face Spaces and ensure writable data dir
RUN useradd -m -u 1000 appuser \
    && mkdir -p /app/data \
    && chown -R appuser:appuser /app

USER appuser
VOLUME ["/app/data"]

EXPOSE 7860

# Dynamically honor cloud-injected $PORT (HF Spaces 7860 / Railway / Render / Docker Compose 8000)
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
