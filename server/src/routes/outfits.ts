import { Router, Request, Response } from "express";
import pool from "../db";
import getUserId from "../util/userid";
import { deleteCacheByPrefix, getCachedJson, setCachedJson } from "../util/cache";
import { buildS3ObjectUrl } from "../util/s3";
import { applyAvatarUrl, applyItemUrls } from "../util/mapping";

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

  const { name, items } = req.body;

  if (!name) {
    res.status(400).json({ error: "name, is required" });
    return;
  }

  const result = await pool.query(
    "INSERT INTO outfits (user_id, name) VALUES ($1, $2) RETURNING id, name, created_at",
    [user_id, name],
  );

  const outfit = result.rows[0];

  if (items.length > 0) {
    await pool.query(
      `INSERT INTO outfit_items (outfit_id, clothing_item_id, position)
         SELECT $1, unnest($2::uuid[]), generate_subscripts($2::uuid[], 1) - 1`,
      [outfit.id, items],
    );
  }

  await deleteCacheByPrefix("outfits:friends:");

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
        SELECT o.id, o.name, o.created_at, o.updated_at,
               COUNT(*) OVER() AS total_count
        FROM outfits o
        WHERE o.user_id = $1
        ${search && search.trim() !== "" ? "AND o.name ILIKE $4" : ""}
        ORDER BY o.created_at DESC
        LIMIT $2 OFFSET $3
      )
      SELECT
        o.id,
        o.name,
        o.created_at,
        o.updated_at,
        o.total_count,
        items.items_json AS items
      FROM all_outfits o
      LEFT JOIN LATERAL (
        SELECT COALESCE(
          json_agg(
            json_build_object(
              'id',            ci.id,
              'name',          ci.name,
              'category',      ci.category,
              'image_data',    CASE WHEN ci.thumbnail_key IS NOT NULL OR ci.image_key IS NOT NULL
                                   THEN NULL
                                   ELSE COALESCE(ci.thumbnail_data, ci.image_data) END,
              'thumbnail_key', ci.thumbnail_key,
              'image_key',     ci.image_key,
              'position',      oi.position
            ) ORDER BY oi.position
          ),
          '[]'::json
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
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const page = parseInt(String(req.query.page)) || 1;
  const size = parseInt(String(req.query.size)) || 10;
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

  const result = await pool.query(
    `WITH friend_ids AS (
       SELECT requester_id AS id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
       UNION
       SELECT addressee_id AS id FROM friendships WHERE requester_id = $1 AND status = 'accepted'
       UNION
       SELECT $1::uuid AS id
     ),
     all_outfits AS (
       SELECT o.id, o.name, o.created_at, o.user_id,
              COUNT(*) OVER() AS total_count
       FROM outfits o
       WHERE o.user_id IN (SELECT id FROM friend_ids)
       ORDER BY o.created_at DESC
       LIMIT $2 OFFSET $3
     )
     SELECT
       o.id,
       o.name,
       o.created_at,
       o.total_count,
       u.username,
       CASE WHEN u.avatar_thumbnail_key IS NOT NULL OR u.avatar_key IS NOT NULL THEN NULL ELSE COALESCE(u.avatar_thumbnail_data, u.avatar_data) END AS avatar_data,
       u.avatar_thumbnail_key,
       u.avatar_key,
       COALESCE(lc.likes_count, 0)::int AS likes_count,
       COALESCE(lm.liked_by_me, false) AS liked_by_me,
       COALESCE(cc.comments_count, 0)::int AS comments_count,
       COALESCE(rc.recent_comments, '[]'::jsonb) AS recent_comments,
       items.items_json AS items
     FROM all_outfits o
     JOIN users u ON u.id = o.user_id
     LEFT JOIN LATERAL (
       SELECT COUNT(*) AS likes_count
       FROM outfit_likes ol
       WHERE ol.outfit_id = o.id
     ) lc ON true
     LEFT JOIN LATERAL (
       SELECT EXISTS (
         SELECT 1 FROM outfit_likes ol
         WHERE ol.outfit_id = o.id AND ol.user_id = $1
       ) AS liked_by_me
     ) lm ON true
     LEFT JOIN LATERAL (
       SELECT COUNT(*) AS comments_count
       FROM outfit_comments oc
       WHERE oc.outfit_id = o.id
     ) cc ON true
     LEFT JOIN LATERAL (
       SELECT COALESCE(
         jsonb_agg(
           jsonb_build_object(
             'id', c.id,
             'body', c.body,
             'created_at', c.created_at,
             'username', c.username,
             'avatar_data', c.avatar_data,
             'avatar_thumbnail_key', c.avatar_thumbnail_key,
             'avatar_key', c.avatar_key
           ) ORDER BY c.created_at ASC
         ),
         '[]'::jsonb
       ) AS recent_comments
       FROM (
         SELECT oc.id, oc.body, oc.created_at, uc.username,
                CASE WHEN uc.avatar_thumbnail_key IS NOT NULL OR uc.avatar_key IS NOT NULL THEN NULL
                     ELSE COALESCE(uc.avatar_thumbnail_data, uc.avatar_data) END AS avatar_data,
                uc.avatar_thumbnail_key, uc.avatar_key
         FROM outfit_comments oc
         JOIN users uc ON uc.id = oc.user_id
         WHERE oc.outfit_id = o.id
         ORDER BY oc.created_at DESC
         LIMIT 3
       ) c
     ) rc ON true
     LEFT JOIN LATERAL (
       SELECT COALESCE(
         json_agg(
           json_build_object(
             'id',            ci.id,
             'name',          ci.name,
             'category',      ci.category,
             'image_data',    CASE WHEN ci.thumbnail_key IS NOT NULL OR ci.image_key IS NOT NULL
                                   THEN NULL
                                   ELSE COALESCE(ci.thumbnail_data, ci.image_data) END,
             'thumbnail_key', ci.thumbnail_key,
             'image_key',     ci.image_key,
             'position',      oi.position
           ) ORDER BY oi.position
         ),
         '[]'::json
       ) AS items_json
       FROM outfit_items oi
       JOIN clothing_items ci ON ci.id = oi.clothing_item_id
       WHERE oi.outfit_id = o.id
     ) items ON true
     ORDER BY o.created_at DESC`,
    [user_id, size, offset],
  );

  const count = result.rows.length > 0 ? parseInt(result.rows[0].total_count) : 0;
  const mappedData = result.rows.map((row) => {
    const outfit = mapOutfitRow(row);
    applyAvatarUrl(outfit);
    outfit.recent_comments = (outfit.recent_comments || []).map((comment: JsonRow) =>
      applyAvatarUrl({ ...comment }),
    );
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
  res.json(payload);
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
       o.created_at,
       o.updated_at,
       COALESCE(
         json_agg(
           json_build_object(
             'id',         ci.id,
             'name',       ci.name,
             'category',   ci.category,
             'image_data', ci.image_data,
             'image_key', ci.image_key,
             'thumbnail_key', ci.thumbnail_key,
             'position',   oi.position
           ) ORDER BY oi.position
         ) FILTER (WHERE ci.id IS NOT NULL),
         '[]'
       ) AS items
     FROM outfits o
     LEFT JOIN outfit_items oi ON oi.outfit_id = o.id
     LEFT JOIN clothing_items ci ON ci.id = oi.clothing_item_id
     WHERE o.id = $1
     GROUP BY o.id`,
    [id],
  );

  if (result.rowCount === 0) {
    res.status(404).json({ error: "Outfit not found" });
    return;
  }

  const outfit = mapOutfitRow(result.rows[0]);

  res.json(outfit);
});

router.delete("/:id", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;

  await pool.query("DELETE FROM outfit_items WHERE outfit_id = $1", [id]);

  await pool.query("DELETE FROM outfits WHERE id = $1 AND user_id = $2", [id, user_id]);

  await Promise.all([
    deleteCacheByPrefix("outfits:friends:"),
    deleteCacheByPrefix(`outfits:likes:${id}`),
    deleteCacheByPrefix(`outfits:comments:${id}`),
  ]);

  res.status(204).send();
});

router.get("/user/:userId", async (req: Request, res: Response) => {
  const { userId } = req.params;

  const result = await pool.query(
    `SELECT
       o.id,
       o.name,
       o.created_at,
       o.updated_at,
       COALESCE(
         json_agg(
           json_build_object(
             'id',         ci.id,
             'name',       ci.name,
             'category',   ci.category,
             'image_data', ci.image_data,
             'image_key', ci.image_key,
             'thumbnail_key', ci.thumbnail_key,
             'position',   oi.position
           ) ORDER BY oi.position
         ) FILTER (WHERE ci.id IS NOT NULL),
         '[]'
       ) AS items
     FROM outfits o
     LEFT JOIN outfit_items oi ON oi.outfit_id = o.id
     LEFT JOIN clothing_items ci ON ci.id = oi.clothing_item_id
     WHERE o.user_id = $1
     GROUP BY o.id
     ORDER BY o.created_at DESC`,
    [userId],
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
    oc.body,
    oc.created_at,
    u.username,
    COALESCE(u.avatar_thumbnail_data, u.avatar_data) AS avatar_data,
    u.avatar_thumbnail_key,
    u.avatar_key
    FROM outfit_comments oc
    LEFT JOIN users u ON u.id = oc.user_id
    WHERE outfit_id = $1
    ORDER BY oc.created_at ASC`,
    [id],
  );

  await setCachedJson(cacheKey, result.rows, ENGAGEMENT_CACHE_TTL_SECONDS);

  res.json(result.rows.map((row) => applyAvatarUrl({ ...row })));
});

router.post("/comment/:id", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;
  const { body } = req.body as { body?: string };

  if (!body?.trim()) {
    res.status(400).json({ error: "Comment body is required" });
    return;
  }

  const result = await pool.query(
    `INSERT INTO outfit_comments (user_id, outfit_id, body)
     VALUES ($1, $2, $3)
     RETURNING id, body, created_at`,
    [user_id, id, body.trim()],
  );

  const comment = result.rows[0];

  const userResult = await pool.query(
    `SELECT username, COALESCE(avatar_thumbnail_data, avatar_data) AS avatar_data, avatar_thumbnail_key, avatar_key FROM users WHERE id = $1`,
    [user_id],
  );

  const mappedUser = applyAvatarUrl({ ...userResult.rows[0] });

  await deleteCacheByPrefix(`outfits:comments:${id}`);
  await deleteCacheByPrefix("outfits:friends:");

  res.status(201).json({
    ...comment,
    username: mappedUser?.username,
    avatar_data: mappedUser?.avatar_data,
  });
});

router.post("/like/:id", async (req: Request, res: Response) => {
  console.log("like endpoint hit");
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

  await deleteCacheByPrefix(`outfits:likes:${id}`);
  await deleteCacheByPrefix("outfits:friends:");

  res.status(201).json({ liked: true });
});

export default router;
