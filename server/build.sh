#!/bin/bash
set -e

# Encrypt .env file
if [ -f .env ]; then
  source .env
    openssl enc -aes-256-cbc -salt -pbkdf2 -in .env -out .env.enc -pass pass:"$ENC_KEY"
  echo ".env.enc created."
else
  echo "No .env file found, skipping encryption."
fi

echo "Building and starting containers..."
docker compose up --build -d

echo "Waiting for database to be ready..."
until docker compose exec db pg_isready -U postgres > /dev/null 2>&1; do
  sleep 1
done

echo "Database is ready."
echo "Redis cache is available at redis://localhost:6379"
echo "Server running at http://localhost"
echo ""
echo "Useful commands:"
echo "  docker compose logs -f server       # view unified logs"
echo "  docker compose logs -f db           # view database logs"
echo "  docker compose logs -f redis        # view redis logs"
echo "  docker compose down                 # stop app"
echo "  docker compose down -v              # stop and reset database"
echo "  docker compose exec server sh       # enter server shell"
echo "  docker compose exec db sh           # enter db shell"