import { Router, Request, Response } from "express";
import pool from "../db";
import getUserId from "../util/userid";
import { deleteCacheByPrefix, getCachedJson, setCachedJson } from "../util/cache";
import { applyAvatarUrl } from "../util/mapping";
import { logError } from "../util/logger";
import { createNotification } from "../util/notifications";

const router = Router();
const FRIENDS_CACHE_TTL_SECONDS = 30;
const ALERTS_CACHE_TTL_SECONDS = 10;

router.post("/request/:username", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { username } = req.params;

    const addressee = await pool.query("SELECT id FROM users WHERE username = $1", [username]);

    if (addressee.rows.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const addressee_id = addressee.rows[0].id;

    const result = await pool.query(
      "INSERT INTO friendships (requester_id, addressee_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING status",
      [user_id, addressee_id],
    );

    await deleteCacheByPrefix(`friendship:alerts:${addressee_id}`);
    await deleteCacheByPrefix(`friendship:status:${user_id}:`);
    await deleteCacheByPrefix(`friendship:status:${addressee_id}:`);

    await createNotification(addressee_id, user_id, "friend_request");

    res.status(201).json(result.rows[0] || { status: "pending" });
  } catch (err) {
    logError(
      "POST /api/friendship/request/:username",
      { username: req.params.username, user_id: getUserId(req) },
      err,
    );
    res.status(500).json({ error: "Failed to send friend request" });
  }
});

router.post("/accept/:username", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { username } = req.params;

    const requester = await pool.query("SELECT id FROM users WHERE username = $1", [username]);

    if (requester.rows.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const requester_id = requester.rows[0].id;

    const result = await pool.query(
      `UPDATE friendships SET status = 'accepted', updated_at = NOW() WHERE addressee_id = $1 AND requester_id = $2 RETURNING status`,
      [user_id, requester_id],
    );

    await Promise.all([
      deleteCacheByPrefix(`friendship:friends:${user_id}`),
      deleteCacheByPrefix(`friendship:friends:${requester_id}`),
      deleteCacheByPrefix(`friendship:alerts:${user_id}`),
      deleteCacheByPrefix(`friendship:status:${user_id}:`),
      deleteCacheByPrefix(`friendship:status:${requester_id}:`),
      deleteCacheByPrefix("outfits:friends:"),
    ]);

    await createNotification(requester_id, user_id, "friend_accepted");

    res.status(201).json(result.rows[0]);
  } catch (err) {
    logError(
      "POST /api/friendship/accept/:username",
      { username: req.params.username, user_id: getUserId(req) },
      err,
    );
    res.status(500).json({ error: "Failed to accept friend request" });
  }
});

router.get("/friends/me", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const cacheKey = `friendship:friends:${user_id}`;
    const cached = await getCachedJson<any[]>(cacheKey);
    if (cached) {
      res.status(200).json(cached);
      return;
    }

    const result = await pool.query(
      `
      SELECT id, id AS user_id, username, avatar_data, avatar_thumbnail_key, avatar_key
      FROM users
      WHERE id IN (
        SELECT requester_id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
        UNION
        SELECT addressee_id FROM friendships WHERE requester_id = $1 AND status = 'accepted'
      )
      `,
      [user_id],
    );

    const mapped = result.rows.map((row: any) => applyAvatarUrl(row));
    await setCachedJson(cacheKey, mapped, FRIENDS_CACHE_TTL_SECONDS);
    res.status(200).json(mapped);
  } catch (err) {
    logError("GET /api/friendship/friends/me", { user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to fetch friends list" });
  }
});

router.get("/friends/:username", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { username } = req.params;
    const cacheKey = `friendship:friends:username:${username}`;
    const cached = await getCachedJson<any[]>(cacheKey);
    if (cached) {
      res.status(200).json(cached);
      return;
    }

    const subject = await pool.query("SELECT id FROM users WHERE username = $1", [username]);

    if (subject.rows.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const user = subject.rows[0].id;

    const result = await pool.query(
      `
      SELECT id, id AS user_id, username, avatar_data, avatar_thumbnail_key, avatar_key
      FROM users
      WHERE id IN (
        SELECT requester_id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
        UNION
        SELECT addressee_id FROM friendships WHERE requester_id = $1 AND status = 'accepted'
      )
      `,
      [user],
    );

    const mapped = result.rows.map((row: any) => applyAvatarUrl(row));
    await setCachedJson(cacheKey, mapped, FRIENDS_CACHE_TTL_SECONDS);
    res.status(200).json(mapped);
  } catch (err) {
    logError(
      "GET /api/friendship/friends/:username",
      { username: req.params.username, user_id: getUserId(req) },
      err,
    );
    res.status(500).json({ error: "Failed to fetch user friends list" });
  }
});

router.get("/alerts", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const cacheKey = `friendship:alerts:${user_id}`;
    const cached = await getCachedJson<any[]>(cacheKey);
    if (cached) {
      res.status(200).json(cached);
      return;
    }

    const result = await pool.query(
      `
      SELECT u.id, u.id AS user_id, u.username, u.avatar_data, u.avatar_thumbnail_key, u.avatar_key
      FROM users u
      JOIN friendships f ON f.requester_id = u.id
      WHERE f.addressee_id = $1 AND f.status = 'pending'
      `,
      [user_id],
    );

    const mapped = result.rows.map((row: any) => applyAvatarUrl(row));
    await setCachedJson(cacheKey, mapped, ALERTS_CACHE_TTL_SECONDS);
    res.status(200).json(mapped);
  } catch (err) {
    logError("GET /api/friendship/alerts", { user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to fetch friendship alerts" });
  }
});

router.get("/status/:username", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { username } = req.params;
    const cacheKey = `friendship:status:${user_id}:${username}`;
    const cached = await getCachedJson<{ status: string }>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const target = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
    if (target.rows.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const target_id = target.rows[0].id;

    const result = await pool.query(
      "SELECT requester_id, addressee_id, status FROM friendships WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)",
      [user_id, target_id],
    );

    if (result.rows.length === 0) {
      const noneStatus = { status: "none" };
      await setCachedJson(cacheKey, noneStatus, ALERTS_CACHE_TTL_SECONDS);
      res.json(noneStatus);
      return;
    }

    const friendship = result.rows[0];
    if (friendship.status === "accepted") {
      const status = { status: "accepted" };
      await setCachedJson(cacheKey, status, ALERTS_CACHE_TTL_SECONDS);
      res.json(status);
    } else if (friendship.requester_id === user_id) {
      const status = { status: "pending_sent" };
      await setCachedJson(cacheKey, status, ALERTS_CACHE_TTL_SECONDS);
      res.json(status);
    } else {
      const status = { status: "pending_received" };
      await setCachedJson(cacheKey, status, ALERTS_CACHE_TTL_SECONDS);
      res.json(status);
    }
  } catch (err) {
    logError(
      "GET /api/friendship/status/:username",
      { username: req.params.username, user_id: getUserId(req) },
      err,
    );
    res.status(500).json({ error: "Failed to fetch friendship status" });
  }
});

router.delete("/:username", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { username } = req.params;

    const target = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
    if (target.rows.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const target_id = target.rows[0].id;

    await pool.query(
      "DELETE FROM friendships WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)",
      [user_id, target_id],
    );

    await Promise.all([
      deleteCacheByPrefix(`friendship:friends:${user_id}`),
      deleteCacheByPrefix(`friendship:friends:${target_id}`),
      deleteCacheByPrefix(`friendship:friends:username:${username}`),
      deleteCacheByPrefix(`friendship:alerts:${user_id}`),
      deleteCacheByPrefix(`friendship:status:${user_id}:`),
      deleteCacheByPrefix(`friendship:status:${target_id}:`),
      deleteCacheByPrefix("outfits:friends:"),
    ]);

    res.status(204).send();
  } catch (err) {
    logError(
      "DELETE /api/friendship/:username",
      { username: req.params.username, user_id: getUserId(req) },
      err,
    );
    res.status(500).json({ error: "Failed to delete friendship" });
  }
});

export default router;
