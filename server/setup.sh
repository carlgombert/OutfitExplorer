set -e

echo "=== Wardrobe Organizer Remote Setup ==="

if ! command -v docker &> /dev/null; then
  echo "📦 Installing Docker..."
  curl -fsSL https://get.docker.com | sh
  sudo systemctl enable docker
  sudo systemctl start docker
  sudo usermod -aG docker "$USER"
  echo "✅ Docker installed. IMPORTANT: You may need to run 'newgrp docker' or log out/in for group changes to take effect."
else
  echo "✅ Docker already installed."
fi

if ! docker compose version &> /dev/null; then
  echo "📦 Installing Docker Compose plugin..."
  sudo apt-get update && sudo apt-get install -y docker-compose-plugin
else
  echo "✅ Docker Compose already installed."
fi

# Decrypt .env file
if [ ! -f .env ]; then
  if [ -f .env.enc ]; then
    read -s -p "🔑 Enter decryption key for .env: " DEC_KEY
    echo ""
    openssl enc -aes-256-cbc -d -pbkdf2 -in .env.enc -out .env -pass pass:"$DEC_KEY"
    echo "✅ .env decrypted."
  else
    echo "❌ No .env or .env.enc found. Please create a .env file manually."
    exit 1
  fi
else
  echo "ℹ️ .env already exists, skipping decryption."
fi

echo "🚀 Building and starting unified monolith container..."
echo "This will build both React (frontend) and Node.js (backend)..."
docker compose up --build -d

echo "⏳ Waiting for database to be ready..."
until docker compose exec db pg_isready -U postgres > /dev/null 2>&1; do
  sleep 1
done

echo ""
echo "=== ✅ Setup complete ==="
echo "Access your app at: http://$(hostname -I | awk '{print $1}'):3000"
echo ""
echo "Useful commands:"
echo "  docker compose logs -f server       # view unified logs"
echo "  docker compose logs -f db           # view database logs"
echo "  docker compose down                 # stop app"
echo "  newgrp docker                        # apply docker permissions without logout"
