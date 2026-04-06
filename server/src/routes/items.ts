import { Router, Request, Response } from "express";
import pool from "../db";
import getUserId from "../util/userid";
import { buildS3ObjectUrl, uploadBase64ToS3, getS3Object } from "../util/s3";
import { applyItemUrls } from "../util/mapping";

const router = Router();

function parseDataUrl(value: string) {
  const match = value.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return {
    contentType: match[1],
    bytes: Buffer.from(match[2], "base64"),
  };
}

router.post("/", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { name, category, image, thumbnail } = req.body;

  if (!name || !category || !image) {
    res.status(400).json({ error: "name, category, and image are required" });
    return;
  }

  const insertResult = await pool.query(
    "INSERT INTO clothing_items (user_id, name, category, image_data, thumbnail_data) VALUES ($1, $2, $3, $4, $5) RETURNING id",
    [user_id, name, category, image, thumbnail || null],
  );
  const itemId = insertResult.rows[0].id as string;

  let imageKey: string | null = null;
  let thumbnailKey: string | null = null;
  try {
    imageKey = await uploadBase64ToS3(`items/${itemId}/full`, image);
    if (thumbnail) {
      thumbnailKey = await uploadBase64ToS3(`items/${itemId}/thumb`, thumbnail);
    }
    if (imageKey || thumbnailKey) {
      await pool.query(
        "UPDATE clothing_items SET image_key = $1, thumbnail_key = $2 WHERE id = $3",
        [imageKey, thumbnailKey, itemId],
      );
    }
  } catch {}

  const finalResult = await pool.query("SELECT * FROM clothing_items WHERE id = $1", [itemId]);
  const finalItem = applyItemUrls(finalResult.rows[0]);

  res.status(201).json(finalItem);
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
  const category = req.query.category as string;
  const search = req.query.search as string;

  let baseQuery = "FROM clothing_items WHERE user_id = $1";
  const params: any[] = [user_id];

  if (category && category !== "All") {
    params.push(category);
    baseQuery += ` AND category = $${params.length}`;
  }

  if (search && search.trim() !== "") {
    params.push(`%${search.trim()}%`);
    baseQuery += ` AND name ILIKE $${params.length}`;
  }

  const countResult = await pool.query(`SELECT COUNT(*) ${baseQuery}`, params);
  const count = parseInt(countResult.rows[0].count);

  const items = await pool.query(
    `SELECT * ${baseQuery} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, size, offset],
  );

  const mappedItems = items.rows.map((item: any) => applyItemUrls(item));

  res.json({
    data: mappedItems,
    page,
    size,
    totalItems: count,
    totalPages: Math.ceil(count / size),
  });
});

router.get("/:id/thumbnail", async (req: Request, res: Response) => {
  const { id } = req.params;

  const result = await pool.query(
    "SELECT thumbnail_key, image_key, COALESCE(thumbnail_data, image_data) AS image_data FROM clothing_items WHERE id = $1",
    [id],
  );

  if (result.rowCount === 0) {
    res.status(404).json({ error: "Image not found" });
    return;
  }

  const thumbnailKey = result.rows[0].thumbnail_key as string | null;
  const imageKey = result.rows[0].image_key as string | null;

  // Try to fetch from S3
  if (thumbnailKey) {
    const s3Object = await getS3Object(thumbnailKey);
    if (s3Object) {
      res.setHeader("Content-Type", s3Object.contentType);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.send(s3Object.body);
      return;
    }
  }

  if (imageKey) {
    const s3Object = await getS3Object(imageKey);
    if (s3Object) {
      res.setHeader("Content-Type", s3Object.contentType);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.send(s3Object.body);
      return;
    }
  }

  // Fall back to database
  const parsed = parseDataUrl(result.rows[0].image_data as string);
  if (!parsed) {
    res.status(400).json({ error: "Invalid image format" });
    return;
  }

  res.setHeader("Content-Type", parsed.contentType);
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.setHeader("ETag", `\"item-${id}-thumb-${parsed.bytes.length}\"`);
  res.send(parsed.bytes);
});

router.get("/:id/image", async (req: Request, res: Response) => {
  const { id } = req.params;

  const result = await pool.query(
    "SELECT image_key, image_data FROM clothing_items WHERE id = $1",
    [id],
  );

  if (result.rowCount === 0) {
    res.status(404).json({ error: "Image not found" });
    return;
  }

  const imageKey = result.rows[0].image_key as string | null;

  // Try to fetch from S3
  if (imageKey) {
    const s3Object = await getS3Object(imageKey);
    if (s3Object) {
      res.setHeader("Content-Type", s3Object.contentType);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.send(s3Object.body);
      return;
    }
  }

  const parsed = parseDataUrl(result.rows[0].image_data as string);
  if (!parsed) {
    res.status(400).json({ error: "Invalid image format" });
    return;
  }

  res.setHeader("Content-Type", parsed.contentType);
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.setHeader("ETag", `\"item-${id}-full-${parsed.bytes.length}\"`);
  res.send(parsed.bytes);
});

router.get("/:id", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;

  // Check if current user is owner OR if they are friends with the owner
  const result = await pool.query(
    `SELECT ci.*, u.username as owner_username,
            EXISTS (
              SELECT 1 FROM friendships 
              WHERE ((requester_id = $1 AND addressee_id = ci.user_id) OR (addressee_id = $1 AND requester_id = ci.user_id))
              AND status = 'accepted'
            ) AS is_friend
     FROM clothing_items ci
     JOIN users u ON u.id = ci.user_id
     WHERE ci.id = $2`,
    [user_id, id],
  );

  if (result.rowCount === 0) {
    res.status(404).json({ error: "Item not found" });
    return;
  }

  const item = result.rows[0];

  if (item.user_id !== user_id && !item.is_friend) {
    res.status(403).json({ error: "You do not have permission to view this item" });
    return;
  }

  const mappingResult = applyItemUrls(item);
  res.json(mappingResult);
});

router.delete("/:id", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;

  await pool.query("DELETE FROM clothing_items WHERE id = $1 AND user_id = $2", [id, user_id]);

  res.status(204).send();
});

export default router;
