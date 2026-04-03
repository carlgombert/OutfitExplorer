#!/bin/bash
set -e

# --- CONFIGURATION ---
DOCKER_USER="carlgombert"
IMAGE_NAME="wardrobe-app"
# ---------------------

echo "Deploying latest image..."

# 1. Pull latest image
docker pull "$DOCKER_USER/$IMAGE_NAME:latest"

# 2. Pull/update compose-managed service images (db/redis)
docker compose pull

# 3. Restart containers
docker compose up -d --remove-orphans

echo "App is live at http://localhost"
