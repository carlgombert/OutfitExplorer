#!/bin/bash
set -e

# --- CONFIGURATION ---
DOCKER_USER="carlgombert"
IMAGE_NAME="wardrobe-app"
# ---------------------

echo "Cleaning up old Docker resources..."
docker system prune -f

echo "Deploying latest image..."

# Ensure production env is active for compose env_file: .env
if [ -f .env.production ]; then
	cp .env.production .env
fi

# 1. Pull latest image
docker pull "$DOCKER_USER/$IMAGE_NAME:latest"

# 2. Pull/update only server image
docker compose -f docker-compose.yml pull server

# 3. Restart only server and ignore db/redis dependencies in production
docker compose -f docker-compose.yml up -d --remove-orphans --no-deps server

echo "App is live at http://localhost"
