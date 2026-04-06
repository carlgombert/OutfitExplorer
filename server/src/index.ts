import "dotenv/config";
import path from "path";
import express, { Request, Response } from "express";
import http from "http";
import net from "net";
import { lookup } from "dns/promises";
import { Server as SocketIOServer } from "socket.io";
import cors from "cors";
import pool from "./db";
import jwt from "jsonwebtoken";
import usersRouter from "./routes/users";
import itemsRouter from "./routes/items";
import outfitsRouter from "./routes/outfits";
import friendshipRouter from "./routes/friendship";
import messagesRouter from "./routes/messages";
import { closeCache, initCache } from "./util/cache";

const app = express();
const PORT = process.env.PORT || 3000;
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
    credentials: true,
  },
});

const userSockets = new Map<string, string>();

io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error("Authentication error"));

  try {
    const JWT_SECRET = process.env.JWT_SECRET || "";
    const payload = jwt.verify(token, JWT_SECRET) as { id: string };
    (socket as any).userId = payload.id;
    next();
  } catch (err) {
    next(new Error("Authentication error"));
  }
});

io.on("connection", (socket) => {
  const userId = (socket as any).userId;
  userSockets.set(userId, socket.id);
  console.log("User connected:", userId, socket.id);

  socket.on("disconnect", () => {
    userSockets.delete(userId);
    console.log("User disconnected:", userId);
  });
});

app.set("io", io);
app.set("userSockets", userSockets);

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));

app.use("/api/users", usersRouter);
app.use("/api/items", itemsRouter);
app.use("/api/outfits", outfitsRouter);
app.use("/api/friendship", friendshipRouter);
app.use("/api/messages", messagesRouter);

const clientPath = path.join(__dirname, "../../client/dist");
app.use(express.static(clientPath));

app.get("/api/ping", (_req: Request, res: Response) => {
  res.json({ message: "API is online" });
});

app.use((req: Request, res: Response) => {
  if (req.path.startsWith("/api")) {
    res.status(404).json({ error: "API endpoint not found" });
    return;
  }
  res.sendFile(path.join(clientPath, "index.html"), (err) => {
    if (err) {
      res.status(200).send("Wardrobe Organizer API is running. (Frontend not found)");
    }
  });
});

async function runStartupMigrations() {
  await pool.query("SELECT 1");
  await pool.query("ALTER TABLE clothing_items ADD COLUMN IF NOT EXISTS thumbnail_data TEXT");
  await pool.query("ALTER TABLE clothing_items ADD COLUMN IF NOT EXISTS image_key TEXT");
  await pool.query("ALTER TABLE clothing_items ADD COLUMN IF NOT EXISTS thumbnail_key TEXT");
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_key TEXT");
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_thumbnail_data TEXT");
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_thumbnail_key TEXT");
  await pool.query(
    "ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT FALSE",
  );
  await pool.query("ALTER TABLE messages ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ");
}

async function runDatabaseNetworkPreflight() {
  const host = process.env.DB_HOST;
  const port = Number(process.env.DB_PORT || 5432);
  const timeoutMs = Number(process.env.DB_NETWORK_CHECK_TIMEOUT_MS || 5000);

  if (!host) {
    throw new Error("DB_HOST is not set");
  }

  const dnsResult = await lookup(host);
  console.log(`Database DNS resolved: ${host} -> ${dnsResult.address}`);

  await new Promise<void>((resolve, reject) => {
    const socket = new net.Socket();

    const cleanup = () => {
      socket.removeAllListeners();
      socket.destroy();
    };

    socket.setTimeout(timeoutMs);

    socket.once("connect", () => {
      cleanup();
      resolve();
    });

    socket.once("timeout", () => {
      cleanup();
      reject(new Error(`TCP connect timeout to ${host}:${port} after ${timeoutMs}ms`));
    });

    socket.once("error", (err) => {
      cleanup();
      reject(new Error(`TCP connect failed to ${host}:${port}: ${(err as Error).message}`));
    });

    socket.connect(port, host);
  });

  console.log(`Database TCP connectivity check passed: ${host}:${port}`);
}

async function runStartupMigrationsWithTimeout() {
  const startupTimeoutMs = Number(process.env.DB_STARTUP_TIMEOUT_MS || 15000);
  await Promise.race([
    runStartupMigrations(),
    new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Database startup check timed out after ${startupTimeoutMs}ms`));
      }, startupTimeoutMs);
    }),
  ]);
}

async function startServer() {
  try {
    await runDatabaseNetworkPreflight();
    await runStartupMigrationsWithTimeout();
    console.log("Connected to PostgreSQL");
  } catch (err) {
    console.error("Failed to connect to PostgreSQL:", err);
    process.exit(1);
  }

  await initCache();

  server.listen(Number(PORT), () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

void startServer();

async function shutdown(signal: string) {
  console.log(`Received ${signal}. Shutting down...`);
  await closeCache();
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
});

export default app;
