#!/bin/bash
set -e

# --- CONFIGURATION ---
DOCKER_USER="carlgombert"
IMAGE_NAME="wardrobe-app"
# ---------------------

echo "Starting Local Prebuild Workflow..."

# 1. Build Frontend Locally
echo "Building Frontend..."
cd client
npm install
npm run build
cd ..

# 2. Build Docker Image (Targeting Linux/AMD64 for EC2)
echo "Building Docker Image..."
docker build --platform linux/amd64 -t "$DOCKER_USER/$IMAGE_NAME:latest" -f server/Dockerfile .

# 3. Push to Registry
echo "Pushing to Docker Hub..."
docker push "$DOCKER_USER/$IMAGE_NAME:latest"

echo "Done. Redis is now included via docker-compose for deployments."
echo "Now go to EC2 and run ./deploy.sh"
