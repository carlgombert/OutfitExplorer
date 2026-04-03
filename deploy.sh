#!/bin/bash
set -e

# --- CONFIGURATION ---
DOCKER_USER="carlgombert"
IMAGE_NAME="wardrobe-app"
COMPOSE_FILES="-f docker-compose.yml -f docker-compose.prod.yml"
# ---------------------

echo "Deploying latest image..."

# Ensure production env is active for compose env_file: .env
if [ -f .env.production ]; then
	cp .env.production .env
fi

# 1. Pull latest image
docker pull "$DOCKER_USER/$IMAGE_NAME:latest"

# 2. Pull/update only server image in production stack
docker compose $COMPOSE_FILES pull server

# 3. Restart only server (db/redis are disabled in prod override)
docker compose $COMPOSE_FILES up -d --remove-orphans server

echo "App is live at http://localhost"
