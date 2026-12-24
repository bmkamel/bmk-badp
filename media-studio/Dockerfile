FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg git ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /studio
COPY scripts/ ./scripts/
COPY config/ ./config/

RUN mkdir -p /studio/artifacts /studio/vendor

CMD ["python3", "scripts/render_smoke.py"]
