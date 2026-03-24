import { Router, Request, Response } from "express";
import pool from "../db";
import getUserId from "../util/userid";

const router = Router();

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

  let baseQuery = `
    FROM outfits o
    LEFT JOIN outfit_items oi ON oi.outfit_id = o.id
    LEFT JOIN clothing_items ci ON ci.id = oi.clothing_item_id
    WHERE o.user_id = $1
  `;
  const params: any[] = [user_id];

  if (search && search.trim() !== "") {
    params.push(`%${search.trim()}%`);
    baseQuery += ` AND o.name ILIKE $${params.length}`;
  }

  const countResult = await pool.query(`SELECT COUNT(DISTINCT o.id) ${baseQuery}`, params);
  const count = parseInt(countResult.rows[0].count);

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
             'position',   oi.position
           ) ORDER BY oi.position
         ) FILTER (WHERE ci.id IS NOT NULL),
         '[]'
       ) AS items
     ${baseQuery}
     GROUP BY o.id
     ORDER BY o.created_at DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, size, offset],
  );

  res.json({
    data: result.rows,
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

  const friendsQuery = `
    SELECT requester_id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
    UNION
    SELECT addressee_id FROM friendships WHERE requester_id = $1 AND status = 'accepted'
  `;

  const baseQuery = `
    FROM outfits o
    JOIN users u ON u.id = o.user_id
    LEFT JOIN outfit_items oi ON oi.outfit_id = o.id
    LEFT JOIN clothing_items ci ON ci.id = oi.clothing_item_id
    WHERE o.user_id IN (${friendsQuery})
  `;

  const countResult = await pool.query(`SELECT COUNT(DISTINCT o.id) ${baseQuery}`, [user_id]);
  const count = parseInt(countResult.rows[0].count);

  const result = await pool.query(
    `SELECT
       o.id,
       o.name,
       o.created_at,
       u.username,
       u.avatar_data,
       COALESCE(
         json_agg(
           json_build_object(
             'id',         ci.id,
             'name',       ci.name,
             'category',   ci.category,
             'image_data', ci.image_data,
             'position',   oi.position
           ) ORDER BY oi.position
         ) FILTER (WHERE ci.id IS NOT NULL),
         '[]'
       ) AS items
     ${baseQuery}
     GROUP BY o.id, u.username, u.avatar_data
     ORDER BY o.created_at DESC
     LIMIT $2 OFFSET $3`,
    [user_id, size, offset],
  );

  res.json({
    data: result.rows,
    meta: {
      page,
      size,
      total: count,
      totalPages: Math.ceil(count / size),
    },
  });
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

  const outfit = result.rows[0];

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

  res.json(result.rows);
});

export default router;
