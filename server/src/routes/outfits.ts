import { Router, Request, Response } from "express";
import pool from "../db";
import getUserId from "../util/userid";
import { deleteCacheByPrefix, getCachedJson, setCachedJson } from "../util/cache";
import { applyAvatarUrl, applyItemUrls } from "../util/mapping";
import { logError } from "../util/logger";
import { createNotification, parseMentionsAndNotify } from "../util/notifications";

const router = Router();
const FEED_CACHE_TTL_SECONDS = 15;
const ENGAGEMENT_CACHE_TTL_SECONDS = 10;

type JsonRow = Record<string, any>;

function mapOutfitRow(row: JsonRow) {
  const mapped = { ...row };
  mapped.items = (mapped.items || []).map((item: JsonRow) => applyItemUrls({ ...item }));
  return mapped;
}

router.post("/", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { name, items, body, is_thread, is_draft } = req.body;

  if (is_thread) {
    if (!body || body.trim() === "") {
      res.status(400).json({ error: "body is required for a thread" });
      return;
    }

    const result = await pool.query(
      "INSERT INTO outfits (user_id, body, is_thread) VALUES ($1, $2, $3) RETURNING id, body, is_thread, created_at",
      [user_id, body.trim(), true],
    );

    await deleteCacheByPrefix("outfits:friends:");

    const io = req.app.get("io");
    const userSockets = req.app.get("userSockets");
    if (io) {
      // Find friends to notify
      const [friendsResult, userResult] = await Promise.all([
        pool.query(
          `SELECT id FROM users WHERE id IN (
            SELECT requester_id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
            UNION
            SELECT addressee_id FROM friendships WHERE requester_id = $1 AND status = 'accepted'
          )`,
          [user_id],
        ),
        pool.query(`SELECT username FROM users WHERE id = $1`, [user_id]),
      ]);

      const authorName = userResult.rows[0]?.username || "A friend";

      for (const friend of friendsResult.rows) {
        const socketId = userSockets.get(friend.id);
        if (socketId) {
          io.to(socketId).emit("new_post", {
            outfit_id: result.rows[0].id,
            username: authorName,
          });
        }
      }
    }

    res.status(201).json(result.rows[0]);
    return;
  }

  if (!name) {
    res.status(400).json({ error: "name is required for an outfit" });
    return;
  }

  const isDraft = is_draft === true;

  const result = await pool.query(
    "INSERT INTO outfits (user_id, name, is_draft) VALUES ($1, $2, $3) RETURNING id, name, is_draft, created_at",
    [user_id, name, isDraft],
  );

  const outfit = result.rows[0];

  if (items && items.length > 0) {
    await pool.query(
      `INSERT INTO outfit_items (outfit_id, clothing_item_id, position)
         SELECT $1, unnest($2::uuid[]), generate_subscripts($2::uuid[], 1) - 1`,
      [outfit.id, items],
    );
  }

  await deleteCacheByPrefix("outfits:friends:");

  // Only notify friends when the outfit is published (not a draft)
  if (!isDraft) {
    const io = req.app.get("io");
    const userSockets = req.app.get("userSockets");
    if (io) {
      // Find friends to notify and author's username
      const [friendsResult, userResult] = await Promise.all([
        pool.query(
          `SELECT id FROM users WHERE id IN (
            SELECT requester_id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
            UNION
            SELECT addressee_id FROM friendships WHERE requester_id = $1 AND status = 'accepted'
          )`,
          [user_id],
        ),
        pool.query(`SELECT username FROM users WHERE id = $1`, [user_id]),
      ]);

      const authorName = userResult.rows[0]?.username || "A friend";

      for (const friend of friendsResult.rows) {
        const socketId = userSockets.get(friend.id);
        if (socketId) {
          io.to(socketId).emit("new_post", {
            outfit_id: outfit.id,
            username: authorName,
          });
        }
      }
    }
  }

  res.status(201).json(outfit);
});

router.get("/", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const page = parseInt(String(req.query.page)) || 1;
  const size = parseInt(String(req.query.size)) || 10;
  const offset = (page - 1) * size;
  const search = req.query.search as string;

  const result = await pool.query(
    `WITH all_outfits AS (
        SELECT o.id, o.name, o.body, o.is_thread, o.is_draft, o.created_at, o.updated_at,
               COUNT(*) OVER() AS total_count
        FROM outfits o
        WHERE o.user_id = $1 AND (o.is_thread = false OR o.is_thread IS NULL)
        ${search && search.trim() !== "" ? "AND (o.name ILIKE $4 OR o.body ILIKE $4)" : ""}
        ORDER BY o.created_at DESC
        LIMIT $2 OFFSET $3
      )
      SELECT
        o.id,
        o.name,
        o.body,
        o.is_thread,
        o.is_draft,
        o.created_at,
        o.updated_at,
        o.total_count,
        items.items_json AS items
      FROM all_outfits o
      LEFT JOIN LATERAL (
        SELECT COALESCE(
          jsonb_agg(
            jsonb_build_object(
              'id',            ci.id,
              'name',          ci.name,
              'category',      ci.category,
              'image_data',    COALESCE(ci.thumbnail_data, ci.image_data),
              'thumbnail_key', ci.thumbnail_key,
              'image_key',     ci.image_key,
              'position',      oi.position
            ) ORDER BY oi.position
          ),
          '[]'::jsonb
        ) AS items_json
        FROM outfit_items oi
        JOIN clothing_items ci ON ci.id = oi.clothing_item_id
        WHERE oi.outfit_id = o.id
      ) items ON true
      ORDER BY o.created_at DESC`,
    search && search.trim() !== ""
      ? [user_id, size, offset, `%${search.trim()}%`]
      : [user_id, size, offset],
  );

  const count = result.rows.length > 0 ? parseInt(result.rows[0].total_count) : 0;
  const mappedData = result.rows.map(mapOutfitRow);

  res.json({
    data: mappedData,
    meta: {
      page,
      size,
      total: count,
      totalPages: Math.ceil(count / size),
    },
  });
});

router.get("/friends", async (req: Request, res: Response) => {
  try {
    const startMem = process.memoryUsage();
    console.log("[GET /api/outfits/friends] start", {
      rssMb: Math.round(startMem.rss / 1024 / 1024),
      heapUsedMb: Math.round(startMem.heapUsed / 1024 / 1024),
      heapTotalMb: Math.round(startMem.heapTotal / 1024 / 1024),
    });

    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const page = Math.max(1, parseInt(String(req.query.page)) || 1);
    const size = Math.min(25, Math.max(1, parseInt(String(req.query.size)) || 10));
    const offset = (page - 1) * size;
    const cacheKey = `outfits:friends:${user_id}:${page}:${size}`;

    const cached = await getCachedJson<{
      data: any[];
      meta: { page: number; size: number; total: number; totalPages: number };
    }>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const baseResult = await pool.query(
      `WITH friend_ids AS (
         SELECT requester_id AS id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
         UNION
         SELECT addressee_id AS id FROM friendships WHERE requester_id = $1 AND status = 'accepted'
         UNION
         SELECT $1::uuid AS id
       ),
       page_outfits AS (
         SELECT o.id, o.name, o.body, o.is_thread, o.created_at, o.user_id,
                COUNT(*) OVER() AS total_count
         FROM outfits o
         WHERE o.user_id IN (SELECT id FROM friend_ids)
           AND o.is_draft = FALSE
         ORDER BY o.created_at DESC
         LIMIT $2 OFFSET $3
       )
       SELECT
         o.id,
         o.user_id,
         o.name,
         o.body,
         o.is_thread,
         o.created_at,
         o.total_count,
         u.username,
         CASE
           WHEN u.avatar_thumbnail_key IS NOT NULL OR u.avatar_key IS NOT NULL THEN NULL
           ELSE COALESCE(u.avatar_thumbnail_data, u.avatar_data)
         END AS avatar_data,
         u.avatar_thumbnail_key,
         u.avatar_key,
         COALESCE((SELECT COUNT(*) FROM outfit_likes ol WHERE ol.outfit_id = o.id), 0)::int AS likes_count,
         EXISTS(SELECT 1 FROM outfit_likes ol WHERE ol.outfit_id = o.id AND ol.user_id = $1) AS liked_by_me,
         COALESCE((SELECT COUNT(*) FROM outfit_comments oc WHERE oc.outfit_id = o.id), 0)::int AS comments_count
       FROM page_outfits o
       JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`,
      [user_id, size, offset],
    );

    const count = baseResult.rows.length > 0 ? parseInt(baseResult.rows[0].total_count) : 0;
    const outfitIds = baseResult.rows.map((row) => row.id as string);

    let itemsByOutfit: Map<string, JsonRow[]> = new Map();

    if (outfitIds.length > 0) {
      const [itemsResult] = await Promise.all([
        pool.query(
          `SELECT
             oi.outfit_id,
             jsonb_agg(
               jsonb_build_object(
                 'id',            ci.id,
                 'name',          ci.name,
                 'category',      ci.category,
                 'image_data',    NULL,
                 'thumbnail_url', '/api/items/' || ci.id || '/thumbnail',
                 'image_url',     '/api/items/' || ci.id || '/image',
                 'thumbnail_key', ci.thumbnail_key,
                 'image_key',     ci.image_key,
                 'position',      oi.position
               ) ORDER BY oi.position ASC
             ) AS items_json
            FROM outfit_items oi
            JOIN clothing_items ci ON ci.id = oi.clothing_item_id
            WHERE oi.outfit_id = ANY($1::uuid[])
            GROUP BY oi.outfit_id`,
          [outfitIds],
        ),
      ]);

      itemsByOutfit = new Map(
        itemsResult.rows.map((row) => [
          row.outfit_id as string,
          (row.items_json || []) as JsonRow[],
        ]),
      );
    }

    const mappedData = baseResult.rows.map((row) => {
      const outfit: JsonRow = {
        ...row,
        items: itemsByOutfit.get(row.id as string) || [],
      };

      outfit.items = (outfit.items || []).map((item: JsonRow) => applyItemUrls({ ...item }));
      applyAvatarUrl(outfit);
      return outfit;
    });

    const payload = {
      data: mappedData,
      meta: {
        page,
        size,
        total: count,
        totalPages: Math.ceil(count / size),
      },
    };

    await setCachedJson(cacheKey, payload, FEED_CACHE_TTL_SECONDS);

    const endMem = process.memoryUsage();
    console.log("[GET /api/outfits/friends] success", {
      rssMb: Math.round(endMem.rss / 1024 / 1024),
      heapUsedMb: Math.round(endMem.heapUsed / 1024 / 1024),
      heapTotalMb: Math.round(endMem.heapTotal / 1024 / 1024),
      outfits: payload.data.length,
      page,
      size,
    });

    res.json(payload);
  } catch (err) {
    logError(
      "GET /api/outfits/friends",
      { user_id: getUserId(req), page: req.query.page, size: req.query.size },
      err,
    );
    res.status(500).json({ error: "Failed to fetch feed" });
  }
});

router.get("/user/:userId", async (req: Request, res: Response) => {
  const { userId } = req.params;
  const requester_id = getUserId(req);

  const result = await pool.query(
    `SELECT
       o.id,
       o.name,
       o.body,
       o.is_thread,
       o.is_draft,
       o.created_at,
       o.updated_at,
       COALESCE(
         jsonb_agg(
           jsonb_build_object(
             'id',         ci.id,
             'name',       ci.name,
             'category',   ci.category,
             'image_data', ci.image_data,
             'image_key', ci.image_key,
             'thumbnail_key', ci.thumbnail_key,
             'position',   oi.position
           ) ORDER BY oi.position
         ) FILTER (WHERE ci.id IS NOT NULL),
         '[]'::jsonb
       ) AS items
     FROM outfits o
     LEFT JOIN outfit_items oi ON oi.outfit_id = o.id
     LEFT JOIN clothing_items ci ON ci.id = oi.clothing_item_id
     WHERE o.user_id = $1
       AND (o.is_draft = FALSE OR o.user_id = $2)
     GROUP BY o.id
     ORDER BY o.created_at DESC`,
    [userId, requester_id],
  );

  res.json(result.rows.map(mapOutfitRow));
});

router.get("/likes/:id", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;
  const cacheKey = `outfits:likes:${id}`;
  const cached = await getCachedJson<any[]>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  const result = await pool.query(
    `SELECT 
      ol.user_id, 
      u.username
    FROM outfit_likes ol
    LEFT JOIN users u ON u.id = ol.user_id
    WHERE ol.outfit_id = $1`,
    [id],
  );

  await setCachedJson(cacheKey, result.rows, ENGAGEMENT_CACHE_TTL_SECONDS);

  res.json(result.rows);
});

router.get("/comments/:id", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;
  const cacheKey = `outfits:comments:${id}`;
  const cached = await getCachedJson<any[]>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  const result = await pool.query(
    `
    SELECT
    oc.id,
    oc.user_id,
    oc.body,
    oc.reply_count,
    oc.created_at,
    u.username,
    COALESCE(u.avatar_thumbnail_data, u.avatar_data) AS avatar_data,
    u.avatar_thumbnail_key,
    u.avatar_key,
    COALESCE((SELECT COUNT(*) FROM comment_likes cl WHERE cl.comment_id = oc.id), 0)::int AS likes_count,
    EXISTS(SELECT 1 FROM comment_likes cl WHERE cl.comment_id = oc.id AND cl.user_id = $1) AS liked_by_me
    FROM outfit_comments oc
    LEFT JOIN users u ON u.id = oc.user_id
    WHERE oc.outfit_id = $2 AND oc.parent_id IS NULL
    ORDER BY oc.created_at ASC`,
    [user_id, id],
  );

  await setCachedJson(cacheKey, result.rows, ENGAGEMENT_CACHE_TTL_SECONDS);

  res.json(result.rows.map((row) => applyAvatarUrl({ ...row })));
});

router.get("/comments/:outfitId/replies/:commentId", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { commentId } = req.params;

  const result = await pool.query(
    `SELECT
       oc.id,
       oc.user_id,
       oc.body,
       oc.parent_id,
       oc.reply_count,
       oc.created_at,
       u.username,
       COALESCE(u.avatar_thumbnail_data, u.avatar_data) AS avatar_data,
       u.avatar_thumbnail_key,
       u.avatar_key,
       COALESCE((SELECT COUNT(*) FROM comment_likes cl WHERE cl.comment_id = oc.id), 0)::int AS likes_count,
       EXISTS(SELECT 1 FROM comment_likes cl WHERE cl.comment_id = oc.id AND cl.user_id = $1) AS liked_by_me
     FROM outfit_comments oc
     LEFT JOIN users u ON u.id = oc.user_id
     WHERE oc.parent_id = $2
     ORDER BY oc.created_at ASC`,
    [user_id, commentId],
  );

  res.json(result.rows.map((row) => applyAvatarUrl({ ...row })));
});

router.get("/comment/:commentId", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { commentId } = req.params;

  const result = await pool.query(
    `SELECT
       oc.id,
       oc.user_id,
       oc.outfit_id,
       oc.body,
       oc.parent_id,
       oc.reply_count,
       oc.created_at,
       u.username,
       COALESCE(u.avatar_thumbnail_data, u.avatar_data) AS avatar_data,
       u.avatar_thumbnail_key,
       u.avatar_key,
       COALESCE((SELECT COUNT(*) FROM comment_likes cl WHERE cl.comment_id = oc.id), 0)::int AS likes_count,
       EXISTS(SELECT 1 FROM comment_likes cl WHERE cl.comment_id = oc.id AND cl.user_id = $1) AS liked_by_me,
       p.username AS parent_username
     FROM outfit_comments oc
     LEFT JOIN users u ON u.id = oc.user_id
     LEFT JOIN outfit_comments poc ON poc.id = oc.parent_id
     LEFT JOIN users p ON p.id = poc.user_id
     WHERE oc.id = $2`,
    [user_id, commentId],
  );

  if (result.rows.length === 0) {
    res.status(404).json({ error: "Comment not found" });
    return;
  }

  res.json(applyAvatarUrl({ ...result.rows[0] }));
});

router.post("/comment/:id", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;
  const { body, parent_id } = req.body as { body?: string; parent_id?: string };

  if (!body?.trim()) {
    res.status(400).json({ error: "Comment body is required" });
    return;
  }

  // If replying, validate parent is a top-level comment
  if (parent_id) {
    const parentCheck = await pool.query(
      `SELECT id, user_id, parent_id FROM outfit_comments WHERE id = $1`,
      [parent_id],
    );
    if (parentCheck.rows.length === 0) {
      res.status(404).json({ error: "Parent comment not found" });
      return;
    }
  }

  const result = await pool.query(
    `INSERT INTO outfit_comments (user_id, outfit_id, body, parent_id)
     VALUES ($1, $2, $3, $4)
     RETURNING id, body, parent_id, created_at, outfit_id`,
    [user_id, id, body.trim(), parent_id || null],
  );

  const comment = result.rows[0];

  // Keep track of which author we already notified to avoid double-notifying on mentions
  let notifiedAuthorId: string | undefined;

  // Recursively increment reply_count on all ancestors
  if (parent_id) {
    await pool.query(
      `WITH RECURSIVE ancestors AS (
        SELECT id, parent_id FROM outfit_comments WHERE id = $1
        UNION ALL
        SELECT oc.id, oc.parent_id FROM outfit_comments oc
        JOIN ancestors a ON a.parent_id = oc.id
      )
      UPDATE outfit_comments SET reply_count = reply_count + 1
      WHERE id IN (SELECT id FROM ancestors)`,
      [parent_id],
    );

    // Notify the parent comment author
    const parentAuthor = await pool.query(
      `SELECT user_id FROM outfit_comments WHERE id = $1`,
      [parent_id],
    );
    if (parentAuthor.rows.length > 0) {
      const pAuthorId = parentAuthor.rows[0].user_id as string;
      notifiedAuthorId = pAuthorId;
      // Use parent_id for the notification so clicking it takes you to the comment being replied to
      await createNotification(pAuthorId, user_id, "reply", id as string, parent_id as string);
    }
  } else {
    // Top-level comment: notify outfit owner
    const outfitOwner = await pool.query(
      `SELECT user_id FROM outfits WHERE id = $1`,
      [id],
    );
    if (outfitOwner.rows.length > 0) {
      const ownerId = outfitOwner.rows[0].user_id as string;
      notifiedAuthorId = ownerId;
      await createNotification(ownerId, user_id, "comment", id as string, comment.id as string);
    }
  }

  // Parse @mentions and send notifications (excluding the author we already notified)
  await parseMentionsAndNotify(body.trim(), user_id, id as string, comment.id as string, notifiedAuthorId);

  const userResult = await pool.query(
    `SELECT id AS user_id, username, COALESCE(avatar_thumbnail_data, avatar_data) AS avatar_data, avatar_thumbnail_key, avatar_key FROM users WHERE id = $1`,
    [user_id],
  );

  const mappedUser = applyAvatarUrl({ ...userResult.rows[0] });

  await deleteCacheByPrefix(`outfits:comments:${id}`);
  await deleteCacheByPrefix("outfits:friends:");

  // Emit real-time update
  const io = req.app.get("io");
  if (io) {
    const counts = await pool.query(
      `SELECT 
         (SELECT COUNT(*) FROM outfit_likes WHERE outfit_id = $1)::int AS likes_count,
         (SELECT COUNT(*) FROM outfit_comments WHERE outfit_id = $1)::int AS comments_count`,
      [id],
    );
    io.to(`outfit:${id}`).emit("outfit_update", {
      outfit_id: id,
      likes_count: counts.rows[0].likes_count,
      comments_count: counts.rows[0].comments_count,
    });
  }

  res.status(201).json({
    ...comment,
    reply_count: 0,
    username: mappedUser?.username,
    avatar_data: mappedUser?.avatar_data,
  });
});

router.delete("/comment/:commentId", async (req: Request, res: Response) => {
  try {
    const user_id = getUserId(req);
    if (!user_id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { commentId } = req.params;

    // Fetch the comment
    const commentResult = await pool.query(
      `SELECT oc.id, oc.user_id, oc.outfit_id, oc.parent_id, oc.reply_count
       FROM outfit_comments oc
       WHERE oc.id = $1`,
      [commentId],
    );

    if (commentResult.rows.length === 0) {
      res.status(404).json({ error: "Comment not found" });
      return;
    }

    const comment = commentResult.rows[0];

    // Check permission: must be comment author OR outfit owner
    const outfitResult = await pool.query(
      `SELECT user_id FROM outfits WHERE id = $1`,
      [comment.outfit_id],
    );
    const outfitOwnerId = outfitResult.rows[0]?.user_id;

    if (comment.user_id !== user_id && outfitOwnerId !== user_id) {
      res.status(403).json({ error: "Not authorized to delete this comment" });
      return;
    }

    if (comment.reply_count > 0) {
      // Tombstone logic: preserve the row for context since it has replies
      await pool.query(
        `UPDATE outfit_comments SET body = '(deleted)' WHERE id = $1`,
        [commentId]
      );
    } else {
      // Leaf node deletion logic
      if (comment.parent_id) {
        // Decrement all ancestors by 1
        await pool.query(
          `WITH RECURSIVE ancestors AS (
            SELECT id, parent_id FROM outfit_comments WHERE id = $1
            UNION ALL
            SELECT oc.id, oc.parent_id FROM outfit_comments oc
            JOIN ancestors a ON a.parent_id = oc.id
          )
          UPDATE outfit_comments SET reply_count = GREATEST(0, reply_count - 1)
          WHERE id IN (SELECT id FROM ancestors)`,
          [comment.parent_id],
        );

        // Refresh parent cache
        await deleteCacheByPrefix(`outfits:comments:replies:${comment.parent_id}`);
      }

      // Delete the leaf comment
      await pool.query(`DELETE FROM outfit_comments WHERE id = $1`, [commentId]);

      // Recursive Cleanup: if parent is now an empty tombstone, purge it too
      let currentParentId = comment.parent_id;
      while (currentParentId) {
        const parentRes = await pool.query(
          `SELECT id, user_id, reply_count, parent_id FROM outfit_comments WHERE id = $1`,
          [currentParentId]
        );
        if (parentRes.rows.length === 0) break;
        const p = parentRes.rows[0];

        if (p.user_id === null && p.reply_count === 0) {
          // It's an empty tombstone - delete it
          const grandParentId = p.parent_id;
          if (grandParentId) {
            // Decrement grandparent and all further ancestors
            await pool.query(
              `WITH RECURSIVE higher_ancestors AS (
                SELECT id, parent_id FROM outfit_comments WHERE id = $1
                UNION ALL
                SELECT oc.id, oc.parent_id FROM outfit_comments oc
                JOIN higher_ancestors ha ON ha.parent_id = oc.id
              )
              UPDATE outfit_comments SET reply_count = GREATEST(0, reply_count - 1)
              WHERE id IN (SELECT id FROM higher_ancestors)`,
              [grandParentId],
            );
          }
          await pool.query(`DELETE FROM outfit_comments WHERE id = $1`, [p.id]);
          currentParentId = grandParentId;
        } else {
          break;
        }
      }
    }

    await Promise.all([
      deleteCacheByPrefix(`outfits:comments:${comment.outfit_id}`),
      deleteCacheByPrefix("outfits:friends:"),
    ]);

    // Emit real-time update
    const io = req.app.get("io");
    if (io) {
      const counts = await pool.query(
        `SELECT 
           (SELECT COUNT(*) FROM outfit_likes WHERE outfit_id = $1)::int AS likes_count,
           (SELECT COUNT(*) FROM outfit_comments WHERE outfit_id = $1)::int AS comments_count`,
        [comment.outfit_id],
      );
      io.to(`outfit:${comment.outfit_id}`).emit("outfit_update", {
        outfit_id: comment.outfit_id,
        likes_count: counts.rows[0].likes_count,
        comments_count: counts.rows[0].comments_count,
      });
    }

    res.status(204).send();
  } catch (err) {
    logError("DELETE /api/outfits/comment/:commentId", { commentId: req.params.commentId, user_id: getUserId(req) }, err);
    res.status(500).json({ error: "Failed to delete comment" });
  }
});

router.post("/comment/:commentId/like", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { commentId } = req.params;

  const exists = await pool.query(
    `SELECT * FROM comment_likes WHERE user_id = $1 AND comment_id = $2`,
    [user_id, commentId],
  );

  if (exists.rows.length > 0) {
    await pool.query(`DELETE FROM comment_likes WHERE user_id = $1 AND comment_id = $2`, [
      user_id,
      commentId,
    ]);
    res.status(201).json({ liked: false });
    return;
  }

  await pool.query(`INSERT INTO comment_likes (user_id, comment_id) VALUES ($1, $2)`, [
    user_id,
    commentId,
  ]);

  // Notify comment author
  const comment = await pool.query(`SELECT user_id, outfit_id FROM outfit_comments WHERE id = $1`, [
    commentId,
  ]);
  if (comment.rows.length > 0) {
    await createNotification(
      comment.rows[0].user_id,
      user_id,
      "like",
      comment.rows[0].outfit_id,
      commentId as string,
    );
  }

  // Emit real-time update
  const io = req.app.get("io");
  if (io) {
    const counts = await pool.query(
      `SELECT 
         (SELECT COUNT(*) FROM outfit_likes WHERE outfit_id = $1)::int AS likes_count,
         (SELECT COUNT(*) FROM outfit_comments WHERE outfit_id = $1)::int AS comments_count`,
      [comment.rows[0].outfit_id],
    );
    io.to(`outfit:${comment.rows[0].outfit_id}`).emit("outfit_update", {
      outfit_id: comment.rows[0].outfit_id,
      likes_count: counts.rows[0].likes_count,
      comments_count: counts.rows[0].comments_count,
    });
  }

  res.status(201).json({ liked: true });
});

router.post("/like/:id", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;

  const exists = await pool.query(
    `SELECT * FROM outfit_likes WHERE user_id = $1 AND outfit_id = $2`,
    [user_id, id],
  );

  if (exists.rows.length > 0) {
    await pool.query(`DELETE FROM outfit_likes WHERE user_id = $1 AND outfit_id = $2`, [
      user_id,
      id,
    ]);
    await deleteCacheByPrefix(`outfits:likes:${id}`);
    await deleteCacheByPrefix("outfits:friends:");
    res.status(201).json({ liked: false });
    return;
  }

  await pool.query(`INSERT INTO outfit_likes (user_id, outfit_id) VALUES ($1, $2)`, [user_id, id]);

  // like notification to outfit owner
  const outfitOwner = await pool.query(`SELECT user_id FROM outfits WHERE id = $1`, [id]);
  if (outfitOwner.rows.length > 0) {
    await createNotification(outfitOwner.rows[0].user_id, user_id, "like", id as string);
  }

  await deleteCacheByPrefix(`outfits:likes:${id}`);
  await deleteCacheByPrefix("outfits:friends:");

  res.status(201).json({ liked: true });
});

router.get("/:id/post", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;

  const [baseResult, itemsResult] = await Promise.all([
    pool.query(
      `WITH friend_ids AS (
        SELECT requester_id AS id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
        UNION
        SELECT addressee_id AS id FROM friendships WHERE requester_id = $1 AND status = 'accepted'
        UNION
        SELECT $1::uuid AS id
      )
      SELECT
        o.id,
        o.user_id,
        o.name,
        o.body,
        o.is_thread,
        o.created_at,
        1 AS total_count,
        u.username,
        CASE
          WHEN u.avatar_thumbnail_key IS NOT NULL OR u.avatar_key IS NOT NULL THEN NULL
          ELSE COALESCE(u.avatar_thumbnail_data, u.avatar_data)
        END AS avatar_data,
        u.avatar_thumbnail_key,
        u.avatar_key,
        COALESCE((SELECT COUNT(*) FROM outfit_likes ol WHERE ol.outfit_id = o.id), 0)::int AS likes_count,
        EXISTS(SELECT 1 FROM outfit_likes ol WHERE ol.outfit_id = o.id AND ol.user_id = $1) AS liked_by_me,
        COALESCE((SELECT COUNT(*) FROM outfit_comments oc WHERE oc.outfit_id = o.id), 0)::int AS comments_count
      FROM outfits o
      JOIN users u ON u.id = o.user_id
      WHERE o.id = $2
        AND (
          u.is_private = FALSE
          OR o.user_id IN (SELECT id FROM friend_ids)
        )`,
      [user_id, id],
    ),
    pool.query(
      `SELECT
         oi.outfit_id,
         COALESCE(
           jsonb_agg(
             jsonb_build_object(
               'id',            ci.id,
               'name',          ci.name,
               'category',      ci.category,
               'image_data',    NULL,
               'thumbnail_url', '/api/items/' || ci.id || '/thumbnail',
               'image_url',     '/api/items/' || ci.id || '/image',
               'thumbnail_key', ci.thumbnail_key,
               'image_key',     ci.image_key,
               'position',      oi.position
             ) ORDER BY oi.position ASC
           ),
           '[]'::jsonb
         ) AS items_json
      FROM outfit_items oi
      JOIN clothing_items ci ON ci.id = oi.clothing_item_id
      WHERE oi.outfit_id = $1
      GROUP BY oi.outfit_id`,
      [id],
    ),
  ]);

  if (baseResult.rows.length === 0) {
    res.status(404).json({ error: "Outfit not found or access denied" });
    return;
  }

  const outfit = applyAvatarUrl({
    ...baseResult.rows[0],
    items: (itemsResult.rows[0]?.items_json || []).map((item: any) =>
      applyItemUrls({ ...item }),
    ),
  });

  res.json(outfit);
});

router.get("/:id", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;

  const result = await pool.query(
    `SELECT
       o.id,
       o.name,
       o.is_draft,
       o.user_id,
       o.created_at,
       o.updated_at,
       COALESCE(
         jsonb_agg(
           jsonb_build_object(
             'id',         ci.id,
             'name',       ci.name,
             'category',   ci.category,
             'image_data', ci.image_data,
             'image_key', ci.image_key,
             'thumbnail_key', ci.thumbnail_key,
             'position',   oi.position
           ) ORDER BY oi.position
         ) FILTER (WHERE ci.id IS NOT NULL),
         '[]'::jsonb
       ) AS items
     FROM outfits o
     LEFT JOIN outfit_items oi ON oi.outfit_id = o.id
     LEFT JOIN clothing_items ci ON ci.id = oi.clothing_item_id
     WHERE o.id = $1
       AND (o.is_draft = FALSE OR o.user_id = $2)
     GROUP BY o.id`,
    [id, user_id],
  );

  if (result.rowCount === 0) {
    res.status(404).json({ error: "Outfit not found" });
    return;
  }

  const outfit = mapOutfitRow(result.rows[0]);

  res.json(outfit);
});

router.put("/:id", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;
  const { name, items, is_draft } = req.body as {
    name?: string;
    items?: string[];
    is_draft?: boolean;
  };

  // Fetch the current outfit to verify ownership
  const ownerResult = await pool.query(
    `SELECT user_id, is_draft FROM outfits WHERE id = $1`,
    [id],
  );

  if (ownerResult.rows.length === 0) {
    res.status(404).json({ error: "Outfit not found" });
    return;
  }

  if (ownerResult.rows[0].user_id !== user_id) {
    res.status(403).json({ error: "Not authorized to update this outfit" });
    return;
  }

  const wasDraft = ownerResult.rows[0].is_draft as boolean;

  // Build update fields
  const setClauses: string[] = ["updated_at = NOW()"];
  const values: any[] = [];

  if (name !== undefined) {
    values.push(name.trim());
    setClauses.push(`name = $${values.length}`);
  }

  if (is_draft !== undefined) {
    values.push(is_draft);
    setClauses.push(`is_draft = $${values.length}`);
  }

  values.push(id);
  const outfitIdParam = `$${values.length}`;

  const updateResult = await pool.query(
    `UPDATE outfits SET ${setClauses.join(", ")}
     WHERE id = ${outfitIdParam}
     RETURNING id, name, is_draft, user_id, created_at, updated_at`,
    values,
  );

  if (items !== undefined) {
    await pool.query(`DELETE FROM outfit_items WHERE outfit_id = $1`, [id]);
    if (items.length > 0) {
      await pool.query(
        `INSERT INTO outfit_items (outfit_id, clothing_item_id, position)
           SELECT $1, unnest($2::uuid[]), generate_subscripts($2::uuid[], 1) - 1`,
        [id, items],
      );
    }
  }

  // Fetch full outfit with items
  const fullResult = await pool.query(
    `SELECT
       o.id,
       o.name,
       o.is_draft,
       o.user_id,
       o.created_at,
       o.updated_at,
       COALESCE(
         jsonb_agg(
           jsonb_build_object(
             'id',         ci.id,
             'name',       ci.name,
             'category',   ci.category,
             'image_data', ci.image_data,
             'image_key', ci.image_key,
             'thumbnail_key', ci.thumbnail_key,
             'position',   oi.position
           ) ORDER BY oi.position
         ) FILTER (WHERE ci.id IS NOT NULL),
         '[]'::jsonb
       ) AS items
     FROM outfits o
     LEFT JOIN outfit_items oi ON oi.outfit_id = o.id
     LEFT JOIN clothing_items ci ON ci.id = oi.clothing_item_id
     WHERE o.id = $1
     GROUP BY o.id`,
    [id],
  );

  await deleteCacheByPrefix("outfits:friends:");

  // If the outfit was just published (draft -> public), notify friends
  const isNowPublished = wasDraft && is_draft === false;
  if (isNowPublished) {
    const io = req.app.get("io");
    const userSockets = req.app.get("userSockets");
    if (io) {
      const [friendsResult, userResult] = await Promise.all([
        pool.query(
          `SELECT id FROM users WHERE id IN (
            SELECT requester_id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
            UNION
            SELECT addressee_id FROM friendships WHERE requester_id = $1 AND status = 'accepted'
          )`,
          [user_id],
        ),
        pool.query(`SELECT username FROM users WHERE id = $1`, [user_id]),
      ]);

      const authorName = userResult.rows[0]?.username || "A friend";

      for (const friend of friendsResult.rows) {
        const socketId = userSockets.get(friend.id);
        if (socketId) {
          io.to(socketId).emit("new_post", {
            outfit_id: id,
            username: authorName,
          });
        }
      }
    }
  }

  res.json(mapOutfitRow(fullResult.rows[0]));
});

router.delete("/:id", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;

  await pool.query("DELETE FROM outfit_items WHERE outfit_id = $1", [id]);
  await pool.query("DELETE FROM outfit_likes WHERE outfit_id = $1", [id]);
  await pool.query("DELETE FROM outfit_comments WHERE outfit_id = $1", [id]);
  await pool.query("DELETE FROM notifications WHERE outfit_id = $1", [id]);
  await pool.query("DELETE FROM calendar_entries WHERE outfit_id = $1", [id]);

  await pool.query("DELETE FROM outfits WHERE id = $1 AND user_id = $2", [id, user_id]);

  await Promise.all([
    deleteCacheByPrefix("outfits:friends:"),
    deleteCacheByPrefix(`outfits:likes:${id}`),
    deleteCacheByPrefix(`outfits:comments:${id}`),
  ]);

  res.status(204).send();
});

export default router;
