# [outfitexplorer.com](http://outfitexplorer.com/)
A full-stack web app to save, organize, and share outfits from your wardrobe.
Started Mar 4, 2025.

<p align="center">
<img src="https://github.com/carlgombert/WardrobeOrganizer/blob/main/images/2026-03-18.png"/>
</p>

## About the Project

Wardrobe Organizer lets you catalog your clothing items, build outfits by combining pieces into slots, and keep everything organized in one place. Upload photos of your clothes, tag them by category, and mix and match them into saved outfits.

## Features

- **User authentication** — secure, stateless registration and login utilizing bcrypt password hashing and JWT tokens.
- **API Response Caching** — integrated TanStack React Query to establish a global frontend cache layer, eliminating repeated API calls and delivering app navigation with minimal loading time.
- **Intelligent Image Classification** — integrated TensorFlow with the MobileNet model to automatically suggest item categories (Tops, Bottoms, Shoes, Accessories) based on user-uploaded images.
- **Scalable Clothing Management** — dynamic image uploading with interactive canvas cropping and compression, allowing users to efficiently organize and categorize clothing data.
- **RESTful API** — Express.js server with TypeScript, modular routing, and parameterized SQL queries.
- **Dockerized deployment** — one-command local environment setup utilizing Docker Compose for the Node.js server and PostgreSQL container.
- **Automated Testing** — comprehensive unit and integration test suite using Vitest and Supertest

## Technologies Used

| Layer    | Stack                           |
| -------- | ------------------------------- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, TensorFlow.js, TanStack Query |
| Server   | Node.js, Express.js, TypeScript |
| Testing  | Vitest, Supertest              |
| Database | PostgreSQL                      |
| Infra    | AWS EC2, Docker, Docker Compose          |

## Development & Deployment

**[Database Relationship Diagram](https://github.com/carlgombert/WardrobeOrganizer/blob/main/documentation/database.md)**

### 1. Local Development
Use this mode when writing code. It keeps the frontend and backend separate for hot-reloading.

**A. Start the Database**
From the `server/` directory:
```bash
docker compose up -d db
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
Use this mode to host the app publicly. The Express server builds and serves the React frontend as a single unit on port 3000.

**First Time Setup (on EC2):**
```bash
cd server
chmod +x *.sh
./setup.sh
```
This installs Docker, decrypts your `.env.enc`, and builds the unified container.

**Updating / Restarting:**
```bash
cd server
./build.sh
```
This triggers the multi-stage Docker build for both React and Node.js.

### Testing

To run the backend test suite, navigate to the `server/` directory and run:

```bash
npm run test:run
```

To see test coverage:

```bash
npm run test:coverage
```
