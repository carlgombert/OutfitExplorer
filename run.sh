#!/bin/bash
set -e

# Unzip frontend assets if the zip file exists
if [ -f client_dist.zip ]; then
    echo "Unzipping frontend assets..."
    mkdir -p client
    unzip -o client_dist.zip -d client/
    echo "Frontend assets unzipped."
else
    echo "No client_dist.zip found, skipping unzip."
fi

# Decrypt .env if .env.enc exists
if [ -f .env.enc ]; then
    echo "Decrypting .env file..."
    openssl enc -aes-256-cbc -d -salt -pbkdf2 -in .env.enc -out .env -pass pass:"$ENC_KEY"
    echo ".env file decrypted."
else
    echo "No .env.enc found, skipping decryption."
fi

echo "Starting containers..."
docker compose -f docker-compose.prod.yml up --build -d

echo "Waiting for database to be ready..."
until docker compose exec db pg_isready -U postgres > /dev/null 2>&1; do
    sleep 1
done

echo "Database is ready."
echo "Server running at http://localhost:3000"
