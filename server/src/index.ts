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
import notificationsRouter from "./routes/notifications";
import storesRouter from "./routes/stores";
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

  socket.on("join_outfit", (outfitId: string) => {
    socket.join(`outfit:${outfitId}`);
    console.log(`User ${userId} joined room outfit:${outfitId}`);
  });

  socket.on("leave_outfit", (outfitId: string) => {
    socket.leave(`outfit:${outfitId}`);
    console.log(`User ${userId} left room outfit:${outfitId}`);
  });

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
app.use("/api/notifications", notificationsRouter);
app.use("/api/stores", storesRouter);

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

  // Comment replies & notifications
  await pool.query(
    "ALTER TABLE outfit_comments ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES outfit_comments(id) ON DELETE CASCADE",
  );
  await pool.query(
    "ALTER TABLE outfit_comments ADD COLUMN IF NOT EXISTS reply_count INT NOT NULL DEFAULT 0",
  );
  await pool.query(
    "CREATE INDEX IF NOT EXISTS idx_outfit_comments_parent ON outfit_comments(parent_id)",
  );

  await pool.query(`ALTER TABLE outfits ADD COLUMN IF NOT EXISTS body TEXT`);
  await pool.query(`ALTER TABLE outfits ADD COLUMN IF NOT EXISTS is_thread BOOLEAN DEFAULT FALSE`);
  await pool.query(`ALTER TABLE outfits ALTER COLUMN name DROP NOT NULL`);
  await pool.query(`ALTER TABLE outfits ADD COLUMN IF NOT EXISTS is_draft BOOLEAN NOT NULL DEFAULT FALSE`);

  // Check if old notifications table exists without recipient_id
  const checkCol = await pool.query(
    `SELECT column_name FROM information_schema.columns WHERE table_name='notifications' AND column_name='recipient_id'`,
  );
  const tableExists = await pool.query(
    `SELECT table_name FROM information_schema.tables WHERE table_name='notifications'`,
  );
  if (tableExists.rows.length > 0 && checkCol.rows.length === 0) {
    console.log("Dropping old notifications table due to schema change...");
    await pool.query("DROP TABLE notifications CASCADE");
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      recipient_id UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      actor_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type         VARCHAR(20) NOT NULL
                       CHECK (type IN ('comment','reply','mention','like','friend_request','friend_accepted')),
      outfit_id    UUID        REFERENCES outfits(id) ON DELETE CASCADE,
      comment_id   UUID        REFERENCES outfit_comments(id) ON DELETE CASCADE,
      is_read      BOOLEAN     NOT NULL DEFAULT FALSE,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(
    "CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id, created_at DESC)",
  );
  await pool.query(
    "CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(recipient_id, is_read) WHERE is_read = FALSE",
  );

  await pool.query(`
    CREATE TABLE IF NOT EXISTS comment_likes (
      user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      comment_id  UUID        NOT NULL REFERENCES outfit_comments(id) ON DELETE CASCADE,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, comment_id)
    )
  `);
  await pool.query(
    "CREATE INDEX IF NOT EXISTS idx_comment_likes_comment ON comment_likes(comment_id)",
  );

  // --- BEGIN BACKFILL ---
  // 1. Backfill 'like' notifications
  await pool.query(`
    INSERT INTO notifications (recipient_id, actor_id, type, outfit_id, created_at, is_read)
    SELECT o.user_id, ol.user_id, 'like', ol.outfit_id, ol.created_at, TRUE
    FROM outfit_likes ol
    JOIN outfits o ON o.id = ol.outfit_id
    WHERE ol.user_id != o.user_id
      AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.recipient_id = o.user_id AND n.actor_id = ol.user_id AND n.type = 'like' AND n.outfit_id = ol.outfit_id
      );
  `);

  // 2. Backfill 'comment' notifications (parent_id IS NULL)
  await pool.query(`
    INSERT INTO notifications (recipient_id, actor_id, type, outfit_id, comment_id, created_at, is_read)
    SELECT o.user_id, oc.user_id, 'comment', oc.outfit_id, oc.id, oc.created_at, TRUE
    FROM outfit_comments oc
    JOIN outfits o ON o.id = oc.outfit_id
    WHERE oc.parent_id IS NULL AND oc.user_id != o.user_id
      AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.recipient_id = o.user_id AND n.actor_id = oc.user_id AND n.type = 'comment' AND n.comment_id = oc.id
      );
  `);

  // 3. Backfill 'reply' notifications (parent_id IS NOT NULL)
  await pool.query(`
    INSERT INTO notifications (recipient_id, actor_id, type, outfit_id, comment_id, created_at, is_read)
    SELECT parent_c.user_id, oc.user_id, 'reply', oc.outfit_id, oc.id, oc.created_at, TRUE
    FROM outfit_comments oc
    JOIN outfit_comments parent_c ON parent_c.id = oc.parent_id
    WHERE oc.parent_id IS NOT NULL AND oc.user_id != parent_c.user_id
        AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.recipient_id = parent_c.user_id AND n.actor_id = oc.user_id AND n.type = 'reply' AND n.comment_id = oc.id
      );
  `);

  // 4. Backfill 'friend_request' and 'friend_accepted'
  await pool.query(`
    INSERT INTO notifications (recipient_id, actor_id, type, created_at, is_read)
    SELECT addressee_id, requester_id, 'friend_request', created_at, TRUE
    FROM friendships
    WHERE NOT EXISTS (
      SELECT 1 FROM notifications n
      WHERE n.recipient_id = friendships.addressee_id AND n.actor_id = friendships.requester_id AND n.type = 'friend_request'
    );
  `);
  await pool.query(`
    INSERT INTO notifications (recipient_id, actor_id, type, created_at, is_read)
    SELECT requester_id, addressee_id, 'friend_accepted', updated_at, TRUE
    FROM friendships
    WHERE status = 'accepted' AND NOT EXISTS (
      SELECT 1 FROM notifications n
      WHERE n.recipient_id = friendships.requester_id AND n.actor_id = friendships.addressee_id AND n.type = 'friend_accepted'
    );
  `);
  // --- END BACKFILL ---

  // GIF comments support
  await pool.query("ALTER TABLE outfit_comments ADD COLUMN IF NOT EXISTS gif_url TEXT");
  await pool.query("ALTER TABLE outfit_comments ALTER COLUMN body SET DEFAULT ''");
  // ── Store ratings ─────────────────────────────────────────────
  await pool.query(`
    CREATE TABLE IF NOT EXISTS store_ratings (
      id          UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id     UUID            NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name        VARCHAR(200)    NOT NULL,
      address     TEXT,
      latitude    DOUBLE PRECISION,
      longitude   DOUBLE PRECISION,
      rating      SMALLINT        NOT NULL CHECK (rating >= 1 AND rating <= 5),
      notes       TEXT,
      tags        TEXT[]          NOT NULL DEFAULT '{}',
      created_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_store_ratings_user ON store_ratings(user_id)");
  await pool.query(
    "CREATE INDEX IF NOT EXISTS idx_store_ratings_location ON store_ratings(latitude, longitude) WHERE latitude IS NOT NULL AND longitude IS NOT NULL",
  );

  await pool.query(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id      UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint     TEXT        NOT NULL,
      p256dh       TEXT        NOT NULL,
      auth         TEXT        NOT NULL,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, endpoint)
    )
  `);
  await pool.query(
    "CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON push_subscriptions(user_id)",
  );

  // ── Outfit Planning ───────────────────────────────────────────
  await pool.query(`
    CREATE TABLE IF NOT EXISTS outfit_plans (
      id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id      UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      outfit_id    UUID        NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
      planned_date DATE        NOT NULL,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(
    "CREATE INDEX IF NOT EXISTS idx_outfit_plans_user_date ON outfit_plans(user_id, planned_date DESC)",
  );

  await pool.query(
    "ALTER TABLE clothing_items ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES store_ratings(id) ON DELETE SET NULL",
  );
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
