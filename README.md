# [outfitexplorer.com](http://outfitexplorer.com/)

A full-stack web app to save, organize, and share outfits from your wardrobe.
Started Mar 4, 2025.

<p align="center">
<img src="https://github.com/carlgombert/WardrobeOrganizer/blob/main/images/2026-03-18.png"/>
</p>

## About the Project

Outfit Explorer is a full-stack wardrobe app for organizing clothing items, building outfits, and sharing them with friends. Upload photos of your clothes, tag them by category, and mix and match pieces into saved outfits.

The app also includes social features like friend requests, messaging, a feed of shared outfits, and profile pages so you can keep track of what your friends are wearing.

## Features

- **User authentication** - secure registration and login with bcrypt password hashing and JWT tokens.

- **Wardrobe and outfit management** - upload clothing photos, categorize items, and build outfits from saved pieces.

- **Social features** - search for users, send and accept friend requests, message friends, and browse a shared outfit feed.

- **Image assistance** - automatically suggest clothing categories from uploaded images using TensorFlow and MobileNet.

- **Frontend caching** - TanStack React Query reduces redundant API calls and keeps navigation fast.

- **RESTful API** - Express.js server with TypeScript, modular routing, and parameterized SQL queries.

- **Real-time messaging** - Socket.IO with JWT authentication provides instant chat between friends.

- **Server-side caching** - Redis is used for hot API responses with automatic invalidation on writes.

- **Automated testing** - comprehensive unit and integration coverage with Vitest and Supertest.

## Technologies Used

| Layer    | Stack                                             |
| -------- | ------------------------------------------------- |
| Frontend | React, TypeScript, Tailwind CSS, TensorFlow.js    |
| Server   | Node.js, Express.js, TypeScript, Socket.IO        |
| Testing  | Vitest, Supertest                                 |
| Database | PostgreSQL, Redis                                 |
| Infra    | AWS EC2, RDS, S3, Elasticache, Docker, Cloudflare |

```mermaid
graph TD
    User([User Device]) --> Browser[Browser]
    Browser -->|HTTPS| Cloudflare[Cloudflare DNS/Proxy]
    Cloudflare --> EC2[AWS EC2 Instance]

    subgraph App [Application on EC2]
        Frontend[React Frontend]
        Backend[Express.js API]
        Socket[Socket.IO]
    end

    subgraph Data [Managed Services]
        Postgres[(PostgreSQL / RDS)]
        Redis[(Redis / ElastiCache)]
        S3[(S3 Media Storage)]
    end

    EC2 --> Frontend
    Frontend <-->|REST API| Backend
    Frontend <==>|Real-time| Socket

    Backend <-->|SQL| Postgres
    Backend <-->|Cache| Redis
    Socket <-->|Messages| Postgres
    Backend -->|Media upload and lookup| S3
    Frontend -->|Cacheable image URLs| S3
```

## Development & Deployment

**[Database Relationship Diagram](https://github.com/carlgombert/WardrobeOrganizer/blob/main/documentation/database.md)**

### 1. Local Development

**A. Start Infrastructure**
From the `server/` directory:

```bash
docker compose up -d db redis
```

**B. Start the Backend**
From the `server/` directory:

```bash
npm install
npm run dev
```

Server runs at `http://localhost:3000/api`

**C. Start the Frontend**
From the `client/` directory:

```bash
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` with Vite HMR.

---

### 2. Production / EC2 Deployment

Build the frontend and Docker image locally, push the image to your registry, and deploy it on EC2.

**A. On your local machine:**

```bash
./build-local.sh
```

Compiles frontend assets and builds a `linux/amd64` Docker image.

**B. On your EC2 Instance:**

```bash
git pull
./deploy.sh
```

Pulls the latest code and restarts the app on Port 80.

### Testing

To run the backend test suite, navigate to the `server/` directory and run:

```bash
cd server
npm run test:run      # Run suite
npm run test:coverage # View statistics
```
