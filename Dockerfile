FROM node:24-alpine AS assets
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --registry=https://registry.npmjs.org
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
ENV VITE_API_URL=/api
RUN npm run build

FROM nginx:alpine AS web
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=assets /app/dist /usr/share/nginx/html

FROM python:3.13-slim AS api
WORKDIR /app
RUN useradd --uid 10001 --create-home studyflow && install -d -o studyflow -g studyflow /data
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/auth.py backend/claim_legacy.py backend/database.py backend/main.py backend/models.py backend/schemas.py ./
USER studyflow
ENV STUDYFLOW_DB=/data/studyflow.db PYTHONDONTWRITEBYTECODE=1
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
