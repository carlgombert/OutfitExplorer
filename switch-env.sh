#!/bin/bash

# Switch between local and production environments

if [ "$1" = "prod" ] || [ "$1" = "production" ]; then
    cp .env.production .env
    cp .env server/.env
    echo "✓ Switched to PRODUCTION environment"
    echo "  - Database: Aurora"
    echo "  - Cache: ElastiCache Redis"
    echo "  - Local postgres/redis services DISABLED"
    echo ""
    echo "  To deploy: docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d"
elif [ "$1" = "local" ] || [ "$1" = "dev" ]; then
    cp .env.local .env
    cp .env server/.env
    echo "✓ Switched to LOCAL development environment"
    echo "  - Database: Local docker postgres"
    echo "  - Cache: Local docker redis (DISABLED)"
    echo ""
    echo "  To run: docker compose up -d"
else
    echo "Usage: ./switch-env.sh [local|prod]"
    echo ""
    echo "Examples:"
    echo "  ./switch-env.sh local      # Use local postgres/redis"
    echo "  ./switch-env.sh prod       # Use AWS Aurora/ElastiCache"
    echo ""
    echo "Current environment (.env):"
    head -3 .env
fi
