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
echo "Server running at http://localhost:3000"
echo ""
echo "Useful commands:"
echo "  docker compose logs -f server       # view server logs"
echo "  docker compose logs -f db           # view database logs"
echo "  docker compose down                 # stop containers"
echo "  docker compose down -v              # stop and reset database"
echo "  docker compose exec server sh       # enter server shell"
echo "  docker compose exec db sh           # enter db shell"
echo "  psql -U postgres -d wardrobe        # enter db"
