import { Router, Request, Response } from "express";
import pool from "../db";
import getUserId from "../util/userid";
import { buildS3ObjectUrl, uploadBase64ToS3, getS3Object } from "../util/s3";
import { applyItemUrls } from "../util/mapping";
import { processItemColorInBackground } from "../util/colorProcessor";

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

  const { name, category, image, thumbnail, color_hex, color_h, color_s, color_l } = req.body;

  if (!name || !category) {
    res.status(400).json({ error: "name and category are required" });
    return;
  }

  const insertResult = await pool.query(
    "INSERT INTO clothing_items (user_id, name, category, image_data, thumbnail_data, color_hex, color_h, color_s, color_l) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id",
    [user_id, name, category, image || null, thumbnail || null, color_hex || null, color_h ?? null, color_s ?? null, color_l ?? null],
  );
  const itemId = insertResult.rows[0].id as string;

  if (image) {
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

    // Trigger color extraction in the background (ASYNCHRONOUS)
    // This ensures the frontend gets an immediate response while the server thinks
    const parsed = parseDataUrl(image);
    if (parsed) {
      void processItemColorInBackground(itemId, parsed.bytes);
    }
  }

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
  const store_id = req.query.store_id as string;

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

  if (store_id) {
    params.push(store_id);
    baseQuery += ` AND store_id = $${params.length}`;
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
  const imageData = result.rows[0].image_data as string | null;
  if (!imageData) {
    res.status(404).json({ error: "No image available" });
    return;
  }
  const parsed = parseDataUrl(imageData);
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

  const imageData = result.rows[0].image_data as string | null;
  if (!imageData) {
    res.status(404).json({ error: "No image available" });
    return;
  }
  const parsed = parseDataUrl(imageData);
  if (!parsed) {
    res.status(400).json({ error: "Invalid image format" });
    return;
  }

  res.setHeader("Content-Type", parsed.contentType);
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.setHeader("ETag", `\"item-${id}-full-${parsed.bytes.length}\"`);
  res.send(parsed.bytes);
});

// Suggest outfit items based on color harmony
router.get("/suggest", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const baseItemId = req.query.base_item as string | undefined;

  // 1. Get base item or random item
  let baseQuery = `
    SELECT * FROM clothing_items 
    WHERE user_id = $1 
  `;
  const params: any[] = [user_id];
  
  if (baseItemId) {
    baseQuery += ` AND id = $2 `;
    params.push(baseItemId);
  } else {
    // Pick random if none provided. Prefer items with color info but fallback to any.
    baseQuery += ` ORDER BY (color_h IS NOT NULL) DESC, RANDOM() LIMIT 1 `;
  }

  const baseRes = await pool.query(baseQuery, params);
  if ((baseRes.rowCount ?? 0) === 0) {
    res.status(404).json({ error: "No items found in your closet. Try uploading some items first!" });
    return;
  }

  const baseItem = baseRes.rows[0];
  const h = baseItem.color_h;
  const hasColor = h !== null && baseItem.color_s !== null;
  const isNeutral = !hasColor || baseItem.color_s < 15 || baseItem.color_l < 20 || baseItem.color_l > 80;

  // We are doing Complementary or Analogous randomly
  const rule = Math.random() > 0.5 ? 'complementary' : 'analogous';

  let matchCondition = ``;
  if (isNeutral) {
     // Match with anything
     matchCondition = `1 = 1`;
  } else if (rule === 'complementary') {
     const target = (h! + 180) % 360;
     // within 20 degrees
     matchCondition = `
       (color_h BETWEEN ${target - 20} AND ${target + 20} OR
        color_h + 360 BETWEEN ${target - 20} AND ${target + 20} OR
        color_h - 360 BETWEEN ${target - 20} AND ${target + 20})
     `;
  } else {
     // analogous (+/- 30 degrees)
     const t1 = (h! + 30) % 360;
     const t2 = (h! - 30 + 360) % 360;
     matchCondition = `
       (color_h BETWEEN ${t1 - 15} AND ${t1 + 15} OR
        color_h + 360 BETWEEN ${t1 - 15} AND ${t1 + 15} OR
        color_h - 360 BETWEEN ${t1 - 15} AND ${t1 + 15})
       OR
       (color_h BETWEEN ${t2 - 15} AND ${t2 + 15} OR
        color_h + 360 BETWEEN ${t2 - 15} AND ${t2 + 15} OR
        color_h - 360 BETWEEN ${t2 - 15} AND ${t2 + 15})
     `;
  }

  // include neutrals as fallback
  matchCondition = `(${matchCondition}) OR (color_s < 15 OR color_l < 20 OR color_l > 80) OR (color_h IS NULL)`;

  // Grab one item per category (ignoring base item's category)
  const categories = ['Tops', 'Bottoms', 'Shoes'];
  const suggestedItems = [baseItem];

  for (const cat of categories) {
    // Strictly skip the category of the base item (e.g. if base is Top, don't suggest another Top)
    if (cat.toLowerCase() === baseItem.category?.toLowerCase()) {
      continue;
    }

    const catRes = await pool.query(
      `SELECT * FROM clothing_items 
       WHERE user_id = $1 AND category = $2 AND id != $3
       AND (${matchCondition})
       ORDER BY (color_h IS NOT NULL) DESC, RANDOM() LIMIT 1`,
      [user_id, cat, baseItem.id]
    );

    if ((catRes.rowCount ?? 0) > 0) {
      suggestedItems.push(catRes.rows[0]);
    } else {
       // fallback: just grab anything from that category
       const fallbackRes = await pool.query(
         `SELECT * FROM clothing_items WHERE user_id = $1 AND category = $2 AND id != $3 ORDER BY RANDOM() LIMIT 1`,
         [user_id, cat, baseItem.id]
       );
       if ((fallbackRes.rowCount ?? 0) > 0) {
         suggestedItems.push(fallbackRes.rows[0]);
       }
    }
  }

  const mapped = suggestedItems.map(applyItemUrls);
  res.json({ rule: isNeutral ? 'neutral_base' : rule, items: mapped });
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
            sr.name as store_name,
            EXISTS (
              SELECT 1 FROM friendships 
              WHERE ((requester_id = $1 AND addressee_id = ci.user_id) OR (addressee_id = $1 AND requester_id = ci.user_id))
              AND status = 'accepted'
            ) AS is_friend
     FROM clothing_items ci
     JOIN users u ON u.id = ci.user_id
     LEFT JOIN store_ratings sr ON sr.id = ci.store_id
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

// Update item name / category
router.put("/:id", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;
  const { name, category, color_hex, color_h, color_s, color_l, store_id } = req.body;

  if (!name && !category && color_hex === undefined && store_id === undefined) {
    res.status(400).json({ error: "At least one field is required to update" });
    return;
  }

  const sets: string[] = [];
  const params: any[] = [];
  let idx = 1;

  if (name) {
    sets.push(`name = $${idx++}`);
    params.push(name);
  }
  if (category) {
    sets.push(`category = $${idx++}`);
    params.push(category);
  }
  if (color_hex !== undefined) {
    sets.push(`color_hex = $${idx++}`);
    params.push(color_hex);
  }
  if (color_h !== undefined) {
    sets.push(`color_h = $${idx++}`);
    params.push(color_h);
  }
  if (color_s !== undefined) {
    sets.push(`color_s = $${idx++}`);
    params.push(color_s);
  }
  if (color_l !== undefined) {
    sets.push(`color_l = $${idx++}`);
    params.push(color_l);
  }
  if (store_id !== undefined) {
    sets.push(`store_id = $${idx++}`);
    params.push(store_id || null);
  }

  params.push(id, user_id);

  const result = await pool.query(
    `UPDATE clothing_items SET ${sets.join(", ")} WHERE id = $${idx++} AND user_id = $${idx} RETURNING *`,
    params,
  );

  if (result.rowCount === 0) {
    res.status(404).json({ error: "Item not found or not owned by you" });
    return;
  }

  const { image, thumbnail } = req.body;
  if (image || thumbnail) {
    let imageKey: string | null = null;
    let thumbnailKey: string | null = null;
    try {
      if (image) imageKey = await uploadBase64ToS3(`items/${id}/full`, image);
      if (thumbnail) thumbnailKey = await uploadBase64ToS3(`items/${id}/thumb`, thumbnail);
      
      const updateSets: string[] = [];
      const updateParams: any[] = [];
      let uIdx = 1;

      if (image) {
        updateSets.push(`image_data = $${uIdx++}`);
        updateParams.push(image);
      }
      if (thumbnail) {
        updateSets.push(`thumbnail_data = $${uIdx++}`);
        updateParams.push(thumbnail);
      }
      if (imageKey) {
        updateSets.push(`image_key = $${uIdx++}`);
        updateParams.push(imageKey);
      }
      if (thumbnailKey) {
        updateSets.push(`thumbnail_key = $${uIdx++}`);
        updateParams.push(thumbnailKey);
      }

      if (updateSets.length > 0) {
        updateParams.push(id);
        await pool.query(
          `UPDATE clothing_items SET ${updateSets.join(", ")} WHERE id = $${uIdx}`,
          updateParams,
        );
      }

      // If a new image was uploaded, trigger re-extraction
      if (image) {
        const parsed = parseDataUrl(image);
        if (parsed) {
          void processItemColorInBackground(id as string, parsed.bytes);
        }
      }
    } catch (err) {
      console.error("Failed to update S3 keys during item edit:", err);
    }
  }

  const finalResult = await pool.query(
    "SELECT ci.*, u.username as owner_username FROM clothing_items ci JOIN users u ON u.id = ci.user_id WHERE ci.id = $1",
    [id]
  );
  const updated = applyItemUrls(finalResult.rows[0]);
  // Re-append the is_friend flag
  updated.is_friend = true;
  res.json(updated);
});

// Batch upload
const BATCH_LIMIT = 20;

router.post("/batch", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { items } = req.body as {
    items: Array<{ name: string; category: string; image: string; thumbnail?: string; color_hex?: string; color_h?: number; color_s?: number; color_l?: number }>;
  };

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "items array is required and must not be empty" });
    return;
  }

  if (items.length > BATCH_LIMIT) {
    res.status(400).json({ error: `Maximum ${BATCH_LIMIT} items per batch` });
    return;
  }

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.name || !item.category || !item.image) {
      res.status(400).json({ error: `Item ${i + 1}: name, category, and image are required` });
      return;
    }
  }

  const created: any[] = [];
  const errors: string[] = [];

  for (const item of items) {
    try {
      const insertResult = await pool.query(
        "INSERT INTO clothing_items (user_id, name, category, image_data, thumbnail_data, color_hex, color_h, color_s, color_l) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id",
        [user_id, item.name, item.category, item.image, item.thumbnail || null, item.color_hex || null, item.color_h ?? null, item.color_s ?? null, item.color_l ?? null],
      );
      const itemId = insertResult.rows[0].id as string;

      let imageKey: string | null = null;
      let thumbnailKey: string | null = null;
      try {
        imageKey = await uploadBase64ToS3(`items/${itemId}/full`, item.image);
        if (item.thumbnail) {
          thumbnailKey = await uploadBase64ToS3(`items/${itemId}/thumb`, item.thumbnail);
        }
        if (imageKey || thumbnailKey) {
          await pool.query(
            "UPDATE clothing_items SET image_key = $1, thumbnail_key = $2 WHERE id = $3",
            [imageKey, thumbnailKey, itemId],
          );
        }
      } catch {}

      const finalResult = await pool.query("SELECT * FROM clothing_items WHERE id = $1", [itemId]);
      created.push(applyItemUrls(finalResult.rows[0]));
    } catch (err) {
      errors.push(`"${item.name}" failed to save`);
    }
  }

  res.status(201).json({ created, errors });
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
