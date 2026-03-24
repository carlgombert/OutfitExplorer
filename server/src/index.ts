import "dotenv/config";
import path from "path";
import express, { Request, Response } from "express";
import http from "http";
import { Server as SocketIOServer } from "socket.io";
import cors from "cors";
import pool from "./db";
import usersRouter from "./routes/users";
import itemsRouter from "./routes/items";
import outfitsRouter from "./routes/outfits";
import friendshipRouter from "./routes/friendship";


const app = express();
const PORT = process.env.PORT || 3000;
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
    credentials: true,
  },
});

io.on("connection", (socket) => {
  console.log("A user connected:", socket.id);
  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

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
    console.log("Connected to PostgreSQL");
  } catch (err) {
    console.error("Failed to connect to PostgreSQL:", err);
  }
  console.log(`Server listening on port ${PORT}`);
});

export default app;
