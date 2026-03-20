#!/bin/bash
set -e

# Encrypt .env file if it exists
if [ -f .env ]; then
    source .env
    openssl enc -aes-256-cbc -salt -pbkdf2 -in .env -out .env.enc -pass pass:"$ENC_KEY"
    echo ".env.enc created."
else
    echo "No .env file found, skipping encryption."
fi

echo "Building frontend..."
cd client
npm install
npm run build
cd ..

echo "Building backend..."
cd server
npm install
npm run build
cd ..

echo "Packaging assets..."
rm -f client_dist.zip
zip -r client_dist.zip client/dist

echo "Build complete."
echo "Please transfer these files to your server:"
echo " - .env.enc"
echo " - client_dist.zip"
echo " - server/dist"
echo " - docker-compose.prod.yml"
echo " - server/Dockerfile.prod"
echo " - run.sh"
echo "Then run ./run.sh on the server."
