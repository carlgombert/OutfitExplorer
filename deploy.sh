#!/bin/bash
set -e

# --- CONFIGURATION ---
DOCKER_USER="carlgombert"
IMAGE_NAME="wardrobe-app"
# ---------------------

echo "Deploying latest image..."

# 1. Pull latest image
docker pull "$DOCKER_USER/$IMAGE_NAME:latest"

# 2. Restart containers
docker compose up -d

echo "App is live at http://localhost:3000"
