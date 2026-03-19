# Wardrobe Organizer

A full-stack web app to save, organize, and plan outfits from your wardrobe.

<p align="center">
<img src="https://github.com/carlgombert/WardrobeOrganizer/blob/main/images/2026-03-05.png"/>
</p>

## About the Project

Wardrobe Organizer lets you catalog your clothing items, build outfits by combining pieces into slots, and keep everything organized in one place. Upload photos of your clothes, tag them by category and color, and mix and match them into saved outfits.

## Features

- **User authentication** — secure registration and login with bcrypt password hashing and JWT tokens
- **Clothing management** — upload and organize clothing items with images and categories
- **Outfit builder** — create outfits by assigning clothing items to up to 6 slots with constraint validation
- **RESTful API** — Express.js server with TypeScript, modular routing, and parameterized SQL queries
- **Dockerized deployment** — one-command setup with Docker Compose for both the server and PostgreSQL database
- **Automated Testing** — comprehensive unit and integration test suite using Vitest and Supertest

## Technologies Used

| Layer    | Stack                           |
| -------- | ------------------------------- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Server   | Node.js, Express.js, TypeScript |
| Testing  | Vitest, Supertest              |
| Database | PostgreSQL                      |
| Infra    | Docker, Docker Compose          |

## Development

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) installed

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
