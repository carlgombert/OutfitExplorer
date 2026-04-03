import "dotenv/config";
import path from "path";
import express, { Request, Response } from "express";
import http from "http";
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

// Allow requests from the Vite dev server
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));

// API Routes
app.use("/api/users", usersRouter);
app.use("/api/items", itemsRouter);
app.use("/api/outfits", outfitsRouter);
app.use("/api/friendship", friendshipRouter);
app.use("/api/messages", messagesRouter);

// Serve static files from the React app (if built)
const clientPath = path.join(__dirname, "../../client/dist");
app.use(express.static(clientPath));

// Health check and root ping
app.get("/api/ping", (_req: Request, res: Response) => {
  res.json({ message: "API is online" });
});

// React Catch-all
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

server.listen(Number(PORT), async () => {
  try {
    await pool.query("SELECT 1");
    await pool.query("ALTER TABLE clothing_items ADD COLUMN IF NOT EXISTS thumbnail_data TEXT");
    await pool.query("ALTER TABLE clothing_items ADD COLUMN IF NOT EXISTS image_key TEXT");
    await pool.query("ALTER TABLE clothing_items ADD COLUMN IF NOT EXISTS thumbnail_key TEXT");
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_key TEXT");
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_thumbnail_data TEXT");
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_thumbnail_key TEXT");
    console.log("Connected to PostgreSQL");
  } catch (err) {
    console.error("Failed to connect to PostgreSQL:", err);
  }

  await initCache();
  console.log(`Server listening on port ${PORT}`);
});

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

export default app;
