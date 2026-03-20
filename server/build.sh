#!/bin/bash
set -e

# Encrypt .env file (if it exists and has an encryption key)
if [ -f .env ]; then
  source .env
  if [ ! -z "$ENC_KEY" ]; then
    openssl enc -aes-256-cbc -salt -pbkdf2 -in .env -out .env.enc -pass pass:"$ENC_KEY"
    echo ".env.enc updated."
  else
    echo "ENC_KEY not found in .env, skipping encryption."
  fi
else
  echo "No .env file found, skipping encryption."
fi

echo "🚀 Building and starting unified monolith container..."
echo "This will build both React (frontend) and Node.js (backend)..."
docker compose up --build -d

echo "⏳ Waiting for database to be ready..."
until docker compose exec db pg_isready -U postgres > /dev/null 2>&1; do
  sleep 1
done

echo "✅ Deployment complete!"
echo "Server running at http://localhost:3000"
echo ""
echo "Useful commands:"
echo "  docker compose logs -f server       # view unified logs"
echo "  docker compose logs -f db           # view database logs"
echo "  docker compose down                 # stop app"
echo "  docker compose down -v              # stop and reset database"
echo "  docker compose exec server sh       # enter server shell"
echo "  docker compose exec db sh           # enter db shell"
