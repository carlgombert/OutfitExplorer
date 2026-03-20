# Wardrobe Organizer

A full-stack web app to save, organize, and share outfits from your wardrobe.

<p align="center">
<img src="https://github.com/carlgombert/WardrobeOrganizer/blob/main/images/2026-03-18.png"/>
</p>

## About the Project

Wardrobe Organizer lets you catalog your clothing items, build outfits by combining pieces into slots, and keep everything organized in one place. Upload photos of your clothes, tag them by category, and mix and match them into saved outfits.

## Features

- **User authentication** — secure, stateless registration and login utilizing bcrypt password hashing and JWT tokens.
- **API Response Caching** — integrated TanStack React Query to establish a global frontend cache layer, eliminating repeated API calls and delivering app navigation with minimal loading time.
- **Scalable Clothing Management** — dynamic image uploading with interactive canvas cropping and compression, allowing users to efficiently organize and categorize clothing data.
- **RESTful API** — Express.js server with TypeScript, modular routing, and parameterized SQL queries.
- **Dockerized deployment** — one-command local environment setup utilizing Docker Compose for the Node.js server and PostgreSQL container.
- **Automated Testing** — comprehensive unit and integration test suite using Vitest and Supertest

## Technologies Used

| Layer    | Stack                           |
| -------- | ------------------------------- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Server   | Node.js, Express.js, TypeScript |
| Testing  | Vitest, Supertest              |
| Database | PostgreSQL                      |
| Infra    | AWS EC2, Docker, Docker Compose          |

## Development

**[Database Relationship Diagram](https://github.com/carlgombert/WardrobeOrganizer/blob/main/documentation/database.md)**

### Quick Start (Docker)

From the `server/` directory:

```bash
./build.sh
```

This builds and starts both the Express server and PostgreSQL database in containers. The server runs at `http://localhost:3000`.

### Remote Server Setup

Clone the repo on your server and run:

```bash
cd server
./setup.sh
```

It will install Docker if needed, decrypt the `.env` file, and start everything.

### Client

From the `client/` directory:

```bash
npm install
npm run dev
```

### Testing

To run the backend test suite, navigate to the `server/` directory and run:

```bash
npm run test:run
```

To see test coverage:

```bash
npm run test:coverage
```
