import { Router, Request, Response } from "express";
import pool from "../db";
import getUserId from "../util/userid";
import { deleteCacheByPrefix, getCachedJson, setCachedJson } from "../util/cache";
import { applyAvatarUrl } from "../util/mapping";
import { logError } from "../util/logger";

const router = Router();
const UNREAD_CACHE_TTL_SECONDS = 5;

type JsonRow = Record<string, any>;

/**
 * GET /api/notifications?page=1&size=20
 *
 * Returns a paginated list of notifications.
 * Like-type notifications are grouped per outfit into a single "like_group" row.
 * All other types are returned individually.
 */
router.get("/", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const page = Math.max(1, parseInt(String(req.query.page)) || 1);
    const size = Math.min(50, Math.max(1, parseInt(String(req.query.size)) || 20));
    const offset = (page - 1) * size;

    // Fetch non-like notifications (individual rows)
    const nonLikeResult = await pool.query(
      `SELECT
         n.id,
         n.type,
         n.outfit_id,
         n.comment_id,
         n.is_read,
         n.created_at,
         u.username AS actor_username,
         COALESCE(u.avatar_thumbnail_data, u.avatar_data) AS actor_avatar_data,
         u.avatar_thumbnail_key AS actor_avatar_thumbnail_key,
         u.avatar_key AS actor_avatar_key,
         u.id AS actor_user_id,
         o.name AS outfit_name,
         f.status AS friendship_status
       FROM notifications n
       JOIN users u ON u.id = n.actor_id
       LEFT JOIN outfits o ON o.id = n.outfit_id
       LEFT JOIN friendships f ON (f.requester_id = n.actor_id AND f.addressee_id = n.recipient_id)
       WHERE n.recipient_id = $1 AND n.type != 'like'
       ORDER BY n.created_at DESC`,
      [user_id],
    );

    // Fetch like notifications grouped by outfit (where comment_id is null)
    const outfitLikeGroupResult = await pool.query(
      `SELECT
         n.outfit_id,
         o.name AS outfit_name,
         MAX(n.created_at) AS created_at,
         bool_or(NOT n.is_read) AS has_unread,
         json_agg(
           json_build_object(
             'id', n.id,
             'username', u.username,
             'avatar_data', COALESCE(u.avatar_thumbnail_data, u.avatar_data),
             'avatar_thumbnail_key', u.avatar_thumbnail_key,
             'avatar_key', u.avatar_key,
             'user_id', u.id
           ) ORDER BY n.created_at DESC
         ) AS actors
       FROM notifications n
       JOIN users u ON u.id = n.actor_id
       LEFT JOIN outfits o ON o.id = n.outfit_id
       WHERE n.recipient_id = $1 AND n.type = 'like' AND n.comment_id IS NULL
       GROUP BY n.outfit_id, o.name
       ORDER BY MAX(n.created_at) DESC`,
      [user_id],
    );

    // Fetch like notifications grouped by comment (where comment_id is NOT null)
    const commentLikeGroupResult = await pool.query(
      `SELECT
         n.comment_id,
         n.outfit_id,
         MAX(n.created_at) AS created_at,
         bool_or(NOT n.is_read) AS has_unread,
         json_agg(
           json_build_object(
             'id', n.id,
             'username', u.username,
             'avatar_data', COALESCE(u.avatar_thumbnail_data, u.avatar_data),
             'avatar_thumbnail_key', u.avatar_thumbnail_key,
             'avatar_key', u.avatar_key,
             'user_id', u.id
           ) ORDER BY n.created_at DESC
         ) AS actors
       FROM notifications n
       JOIN users u ON u.id = n.actor_id
       WHERE n.recipient_id = $1 AND n.type = 'like' AND n.comment_id IS NOT NULL
       GROUP BY n.comment_id, n.outfit_id
       ORDER BY MAX(n.created_at) DESC`,
      [user_id],
    );

    // Build unified list — merge non-likes and like groups, then sort by created_at desc
    const items: JsonRow[] = [];

    for (const row of nonLikeResult.rows) {
      const actor = applyAvatarUrl({
        user_id: row.actor_user_id,
        avatar_data: row.actor_avatar_data,
        avatar_thumbnail_key: row.actor_avatar_thumbnail_key,
        avatar_key: row.actor_avatar_key,
        username: row.actor_username,
      });
      items.push({
        id: row.id,
        type: row.type,
        outfit_id: row.outfit_id,
        outfit_name: row.outfit_name,
        comment_id: row.comment_id,
        is_read: row.is_read,
        created_at: row.created_at,
        actor_username: actor.username,
        actor_avatar_data: actor.avatar_data,
        friendship_status: row.friendship_status,
      });
    }

    for (const row of outfitLikeGroupResult.rows) {
      const actors = (row.actors || []).map((a: JsonRow) =>
        applyAvatarUrl({ ...a }),
      );
      const latest = actors[0] || {};
      items.push({
        id: `like_group_${row.outfit_id}`,
        type: "like_group",
        outfit_id: row.outfit_id,
        outfit_name: row.outfit_name,
        is_read: !row.has_unread,
        created_at: row.created_at,
        actor_username: latest.username,
        actor_avatar_data: latest.avatar_data,
        other_count: Math.max(0, actors.length - 1),
        all_actors: actors.map((a: JsonRow) => ({
          username: a.username,
          avatar_data: a.avatar_data,
        })),
      });
    }

    for (const row of commentLikeGroupResult.rows) {
      const actors = (row.actors || []).map((a: JsonRow) =>
        applyAvatarUrl({ ...a }),
      );
      const latest = actors[0] || {};
      items.push({
        id: `like_comment_group_${row.comment_id}`,
        type: "like_comment_group",
        comment_id: row.comment_id,
        outfit_id: row.outfit_id,
        is_read: !row.has_unread,
        created_at: row.created_at,
        actor_username: latest.username,
        actor_avatar_data: latest.avatar_data,
        other_count: Math.max(0, actors.length - 1),
        all_actors: actors.map((a: JsonRow) => ({
          username: a.username,
          avatar_data: a.avatar_data,
        })),
      });
    }

    // Sort combined list by created_at descending
    items.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );

    // Paginate
    const total = items.length;
    const paginated = items.slice(offset, offset + size);

    res.json({
      data: paginated,
      meta: {
        page,
        size,
        total,
        totalPages: Math.ceil(total / size),
      },
    });
  } catch (err) {
    logError("GET /api/notifications", { user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

/**
 * GET /api/notifications/unread-count
 */
router.get("/unread-count", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const cacheKey = `notifications:unread:${user_id}`;
    const cached = await getCachedJson<{ count: number }>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const result = await pool.query(
      `SELECT COUNT(*)::int AS count FROM notifications WHERE recipient_id = $1 AND is_read = FALSE`,
      [user_id],
    );

    const payload = { count: result.rows[0]?.count || 0 };
    await setCachedJson(cacheKey, payload, UNREAD_CACHE_TTL_SECONDS);
    res.json(payload);
  } catch (err) {
    logError("GET /api/notifications/unread-count", { user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to fetch unread count" });
  }
});

/**
 * POST /api/notifications/mark-read
 * Body: { ids: string[] } or { all: true }
 */
router.post("/mark-read", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { ids, all } = req.body as { ids?: string[]; all?: boolean };

    if (all) {
      await pool.query(
        `UPDATE notifications SET is_read = TRUE WHERE recipient_id = $1 AND is_read = FALSE`,
        [user_id],
      );
    } else if (ids && ids.length > 0) {
      // Filter out synthetic like_group IDs — mark individual like notifications by outfit_id
      const realIds: string[] = [];
      const likeGroupOutfitIds: string[] = [];
      const likeGroupCommentIds: string[] = [];
      for (const id of ids) {
        if (id.startsWith("like_group_")) {
          likeGroupOutfitIds.push(id.replace("like_group_", ""));
        } else if (id.startsWith("like_comment_group_")) {
          likeGroupCommentIds.push(id.replace("like_comment_group_", ""));
        } else {
          realIds.push(id);
        }
      }

      if (realIds.length > 0) {
        await pool.query(
          `UPDATE notifications SET is_read = TRUE WHERE recipient_id = $1 AND id = ANY($2::uuid[]) AND is_read = FALSE`,
          [user_id, realIds],
        );
      }

      if (likeGroupOutfitIds.length > 0) {
        await pool.query(
          `UPDATE notifications SET is_read = TRUE WHERE recipient_id = $1 AND type = 'like' AND outfit_id = ANY($2::uuid[]) AND comment_id IS NULL AND is_read = FALSE`,
          [user_id, likeGroupOutfitIds],
        );
      }

      if (likeGroupCommentIds.length > 0) {
        await pool.query(
          `UPDATE notifications SET is_read = TRUE WHERE recipient_id = $1 AND type = 'like' AND comment_id = ANY($2::uuid[]) AND is_read = FALSE`,
          [user_id, likeGroupCommentIds],
        );
      }
    }

    await deleteCacheByPrefix(`notifications:unread:${user_id}`);
    res.json({ ok: true });
  } catch (err) {
    logError("POST /api/notifications/mark-read", { user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to mark notifications read" });
  }
});

/**
 * POST /api/notifications/subscribe
 */
router.post("/subscribe", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { endpoint, keys } = req.body as {
      endpoint: string;
      keys: { p256dh: string; auth: string };
    };

    if (!endpoint || !keys || !keys.p256dh || !keys.auth) {
      res.status(400).json({ error: "Invalid subscription" });
      return;
    }

    await pool.query(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, endpoint) DO UPDATE
       SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
      [user_id, endpoint, keys.p256dh, keys.auth]
    );

    res.json({ ok: true });
  } catch (err) {
    logError("POST /api/notifications/subscribe", { user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to subscribe to push notifications" });
  }
});

/**
 * POST /api/notifications/unsubscribe
 */
router.post("/unsubscribe", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { endpoint } = req.body as { endpoint: string };

    if (!endpoint) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }

    await pool.query(
      `DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2`,
      [user_id, endpoint]
    );

    res.json({ ok: true });
  } catch (err) {
    logError("POST /api/notifications/unsubscribe", { user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to unsubscribe from push notifications" });
  }
});

export default router;
