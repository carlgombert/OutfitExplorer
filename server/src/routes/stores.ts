import { Router, Request, Response, NextFunction } from "express";
import pool from "../db";
import getUserId from "../util/userid";
import { logError } from "../util/logger";

const router = Router();

// ── Simple in-memory rate limiter (per user per endpoint group) ──
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user_id = getUserId(req) ?? req.ip ?? "anon";
    const key = `${user_id}:${req.method}:${req.path}`;
    const now = Date.now();
    const entry = rateLimitMap.get(key);

    if (!entry || now > entry.resetAt) {
      rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (entry.count >= maxRequests) {
      res.status(429).json({ error: "Too many requests. Please try again later." });
      return;
    }

    entry.count += 1;
    next();
  };
}

const readLimit = rateLimit(60, 60_000);   // 60 reads per minute
const writeLimit = rateLimit(20, 60_000);  // 20 writes per minute

// ── GET /api/stores ─────────────────────────────────────────────
// Returns all store ratings created by the authenticated user.
router.get("/", readLimit, async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const result = await pool.query(
      `SELECT id, name, address, latitude, longitude, rating, notes, tags, created_at, updated_at
       FROM store_ratings
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [user_id],
    );

    res.json(result.rows);
  } catch (err) {
    logError("GET /api/stores", { user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to fetch store ratings" });
  }
});

// ── GET /api/stores/map ──────────────────────────────────────────
// Returns store ratings for the authenticated user AND their accepted friends.
// Friend data is only returned for non-private users or when the current user
// is friends with them (privacy enforced at the friendship level).
router.get("/map", readLimit, async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const result = await pool.query(
      `SELECT
         sr.id,
         sr.name,
         sr.address,
         sr.latitude,
         sr.longitude,
         sr.rating,
         sr.notes,
         sr.tags,
         sr.created_at,
         u.username,
         u.avatar_thumbnail_data,
         (sr.user_id = $1) AS is_own
       FROM store_ratings sr
       JOIN users u ON u.id = sr.user_id
       WHERE
         sr.user_id = $1
         OR sr.user_id IN (
           SELECT requester_id FROM friendships
           WHERE addressee_id = $1 AND status = 'accepted'
           UNION
           SELECT addressee_id FROM friendships
           WHERE requester_id = $1 AND status = 'accepted'
         )
       ORDER BY sr.created_at DESC`,
      [user_id],
    );

    res.json(result.rows);
  } catch (err) {
    logError("GET /api/stores/map", { user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to fetch map store ratings" });
  }
});

// ── POST /api/stores ─────────────────────────────────────────────
router.post("/", writeLimit, async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { name, address, latitude, longitude, rating, notes, tags } = req.body;

    if (!name || typeof name !== "string" || name.trim() === "") {
      res.status(400).json({ error: "Store name is required" });
      return;
    }

    if (!rating || typeof rating !== "number" || rating < 1 || rating > 5) {
      res.status(400).json({ error: "Rating must be between 1 and 5" });
      return;
    }

    const tagsArray = Array.isArray(tags) ? tags : [];

    const result = await pool.query(
      `INSERT INTO store_ratings (user_id, name, address, latitude, longitude, rating, notes, tags)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, name, address, latitude, longitude, rating, notes, tags, created_at, updated_at`,
      [
        user_id,
        name.trim(),
        address || null,
        latitude ?? null,
        longitude ?? null,
        rating,
        notes || null,
        tagsArray,
      ],
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    logError("POST /api/stores", { user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to create store rating" });
  }
});

// ── PUT /api/stores/:id ──────────────────────────────────────────
router.put("/:id", writeLimit, async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { id } = req.params;
    const { name, address, latitude, longitude, rating, notes, tags } = req.body;

    if (name !== undefined && (typeof name !== "string" || name.trim() === "")) {
      res.status(400).json({ error: "Store name cannot be empty" });
      return;
    }

    if (rating !== undefined && (typeof rating !== "number" || rating < 1 || rating > 5)) {
      res.status(400).json({ error: "Rating must be between 1 and 5" });
      return;
    }

    const existing = await pool.query(
      "SELECT id FROM store_ratings WHERE id = $1 AND user_id = $2",
      [id, user_id],
    );

    if (existing.rowCount === 0) {
      res.status(404).json({ error: "Store rating not found" });
      return;
    }

    const result = await pool.query(
      `UPDATE store_ratings
       SET
         name = COALESCE($1, name),
         address = COALESCE($2, address),
         latitude = COALESCE($3, latitude),
         longitude = COALESCE($4, longitude),
         rating = COALESCE($5, rating),
         notes = COALESCE($6, notes),
         tags = COALESCE($7, tags),
         updated_at = NOW()
       WHERE id = $8 AND user_id = $9
       RETURNING id, name, address, latitude, longitude, rating, notes, tags, created_at, updated_at`,
      [
        name?.trim() ?? null,
        address ?? null,
        latitude ?? null,
        longitude ?? null,
        rating ?? null,
        notes ?? null,
        Array.isArray(tags) ? tags : null,
        id,
        user_id,
      ],
    );

    res.json(result.rows[0]);
  } catch (err) {
    logError("PUT /api/stores/:id", { id: req.params.id, user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to update store rating" });
  }
});

// ── DELETE /api/stores/:id ───────────────────────────────────────
router.delete("/:id", writeLimit, async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { id } = req.params;

    const result = await pool.query(
      "DELETE FROM store_ratings WHERE id = $1 AND user_id = $2 RETURNING id",
      [id, user_id],
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: "Store rating not found" });
      return;
    }

    res.status(204).send();
  } catch (err) {
    logError("DELETE /api/stores/:id", { id: req.params.id, user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to delete store rating" });
  }
});

export default router;
