FROM node:22-alpine AS frontend-build
WORKDIR /frontend
COPY frontend/pladin_frontend/package*.json ./
RUN npm ci
COPY frontend/pladin_frontend/ ./
RUN npm run build

FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN apt-get update \
    && apt-get install -y --no-install-recommends nginx supervisor gettext-base \
    && rm -f /etc/nginx/sites-enabled/default \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY backend ./backend
COPY scripts/seed_demo_data.py ./scripts/seed_demo_data.py
COPY --from=frontend-build /frontend/dist /usr/share/nginx/html
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY docker/supervisord.conf /etc/supervisor/conf.d/pladin.conf
COPY docker/start.sh /usr/local/bin/pladin-start
RUN chmod +x /usr/local/bin/pladin-start \
    && mkdir -p /app/data /run/nginx
EXPOSE 80
ENTRYPOINT ["/usr/local/bin/pladin-start"]
