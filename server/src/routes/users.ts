import { Router, Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import pool from "../db";
import getUserId from "../util/userid";
import { getS3Object, uploadBase64ToS3 } from "../util/s3";
import { applyAvatarUrl } from "../util/mapping";

const router = Router();

const JWT_SECRET = process.env.JWT_SECRET || "";

function normalizeUsername(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
}

function parseDataUrl(value: string) {
  const match = value.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return {
    contentType: match[1],
    bytes: Buffer.from(match[2], "base64"),
  };
}

router.post("/create", async (req: Request, res: Response) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    res.status(400).json({ error: "Username, Email and password are required" });
    return;
  }

  const existing_email = await pool.query("SELECT id FROM users WHERE email = $1", [email]);
  if (existing_email.rows.length > 0) {
    res.status(409).json({ error: "A user with this email already exists" });
    return;
  }

  const username_final = username.replaceAll(" ", "_").toLowerCase();

  const existing_username = await pool.query("SELECT id FROM users WHERE username = $1", [
    username_final,
  ]);
  if (existing_username.rows.length > 0) {
    res.status(409).json({ error: "A user with this username already exists" });
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const result = await pool.query(
    "INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, email, created_at",
    [username_final, email, hashedPassword],
  );

  const user = result.rows[0];
  const token = jwt.sign({ id: user.id, username: user.username, email: user.email }, JWT_SECRET, {
    expiresIn: "7d",
  });

  res.status(201).json({ token, username: user.username });
});

router.post("/login", async (req: Request, res: Response) => {
  const { email, username, password } = req.body;
  const rawIdentifier = (email || username || "").trim();
  const identifier = rawIdentifier.includes("@")
    ? rawIdentifier.toLowerCase()
    : normalizeUsername(rawIdentifier);

  if (!identifier || !password) {
    res.status(400).json({ error: "Email or username and password are required" });
    return;
  }

  const existing = await pool.query(
    "SELECT id FROM users WHERE LOWER(email) = LOWER($1) OR username = $1",
    [identifier],
  );
  if (existing.rows.length == 0) {
    res.status(409).json({ error: "User doesn't exist" });
    return;
  }

  const result = await pool.query(
    "SELECT * FROM users WHERE LOWER(email) = LOWER($1) OR username = $1",
    [identifier],
  );

  const user = result.rows[0];
  const isMatch = await bcrypt.compare(password, user.password_hash);

  if (!isMatch) {
    res.status(400).json({ error: "Incorrect password" });
    return;
  }

  const token = jwt.sign({ id: user.id, username: user.username, email: user.email }, JWT_SECRET, {
    expiresIn: "7d",
  });

  res.status(200).json({ token, username: user.username });
});

router.post("/edit", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { username, bio, is_private, avatar_data, avatar_thumbnail_data } = req.body;

  const updates: string[] = [];
  const values: any[] = [];
  let paramIdx = 1;

  if (username !== undefined) {
    const username_final = username.replaceAll(" ", "_").toLowerCase();
    const existing = await pool.query("SELECT id FROM users WHERE username = $1 AND id != $2", [
      username_final,
      user_id,
    ]);
    if (existing.rows.length > 0) {
      res.status(409).json({ error: "A user with this username already exists" });
      return;
    }
    updates.push(`username = $${paramIdx++}`);
    values.push(username_final);
  }

  if (bio !== undefined) {
    updates.push(`bio = $${paramIdx++}`);
    values.push(bio);
  }

  if (is_private !== undefined) {
    updates.push(`is_private = $${paramIdx++}`);
    values.push(is_private);
  }

  if (avatar_data !== undefined) {
    updates.push(`avatar_data = $${paramIdx++}`);
    values.push(avatar_data);
  }

  if (avatar_thumbnail_data !== undefined) {
    updates.push(`avatar_thumbnail_data = $${paramIdx++}`);
    values.push(avatar_thumbnail_data);
  }

  if (updates.length > 0) {
    values.push(user_id);
    const query = `UPDATE users SET ${updates.join(", ")}, updated_at = NOW() WHERE id = $${paramIdx++} RETURNING id`;
    const updateResult = await pool.query(query, values);

    try {
      let avatarKey: string | null = null;
      let avatarThumbKey: string | null = null;

      if (avatar_data) {
        avatarKey = await uploadBase64ToS3(`avatars/${user_id}/full`, avatar_data);
      }
      if (avatar_thumbnail_data) {
        avatarThumbKey = await uploadBase64ToS3(`avatars/${user_id}/thumb`, avatar_thumbnail_data);
      }

      if (avatarKey || avatarThumbKey) {
        const keyUpdates: string[] = [];
        const keyValues: any[] = [];
        let kIdx = 1;
        if (avatarKey) {
          keyUpdates.push(`avatar_key = $${kIdx++}`);
          keyValues.push(avatarKey);
        }
        if (avatarThumbKey) {
          keyUpdates.push(`avatar_thumbnail_key = $${kIdx++}`);
          keyValues.push(avatarThumbKey);
        }
        keyValues.push(user_id);
        await pool.query(
          `UPDATE users SET ${keyUpdates.join(", ")} WHERE id = $${kIdx}`,
          keyValues,
        );
      }
    } catch (e) {
      console.error("S3 Avatar Upload failed:", e);
    }

    const finalResult = await pool.query("SELECT * FROM users WHERE id = $1", [user_id]);
    const user = applyAvatarUrl(finalResult.rows[0]);
    delete user.password_hash;
    res.status(200).json(user);
  } else {
    const result = await pool.query("SELECT * FROM users WHERE id = $1", [user_id]);
    const user = applyAvatarUrl(result.rows[0]);
    delete user.password_hash;
    res.status(200).json(user);
  }
});

router.get("/me", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const result = await pool.query("SELECT * FROM users WHERE id = $1", [user_id]);
  if (result.rows.length === 0) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const user = applyAvatarUrl(result.rows[0]);
  delete user.password_hash;

  res.status(200).json(user);
});

router.get("/:id/avatar", async (req: Request, res: Response) => {
  const { id } = req.params;

  const result = await pool.query(
    "SELECT avatar_thumbnail_key, avatar_key, COALESCE(avatar_thumbnail_data, avatar_data) AS avatar_data FROM users WHERE id = $1",
    [id],
  );

  if (result.rowCount === 0) {
    res.status(404).json({ error: "Avatar not found" });
    return;
  }

  const thumbKey = result.rows[0].avatar_thumbnail_key as string | null;
  const fullKey = result.rows[0].avatar_key as string | null;

  if (thumbKey) {
    const s3Object = await getS3Object(thumbKey);
    if (s3Object) {
      res.setHeader("Content-Type", s3Object.contentType);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.send(s3Object.body);
      return;
    }
  }

  if (fullKey) {
    const s3Object = await getS3Object(fullKey);
    if (s3Object) {
      res.setHeader("Content-Type", s3Object.contentType);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.send(s3Object.body);
      return;
    }
  }

  const dataUrl = result.rows[0].avatar_data as string | null;
  if (!dataUrl) {
    res.status(404).json({ error: "Avatar not found" });
    return;
  }

  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    res.status(400).json({ error: "Invalid avatar format" });
    return;
  }

  res.setHeader("Content-Type", parsed.contentType);
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.setHeader("ETag", `\"user-${id}-avatar-${parsed.bytes.length}\"`);
  res.send(parsed.bytes);
});

router.get("/:id", async (req: Request, res: Response) => {
  const { id } = req.params;

  const result = await pool.query(
    "SELECT id, username, bio, avatar_data, avatar_thumbnail_key, avatar_key, is_private, created_at FROM users WHERE id = $1",
    [id],
  );

  if (result.rows.length === 0) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const user = applyAvatarUrl(result.rows[0]);
  res.status(200).json(user);
});

router.get("/username/:username", async (req: Request, res: Response) => {
  const { username } = req.params;

  const result = await pool.query(
    "SELECT id, username, bio, avatar_data, avatar_thumbnail_key, avatar_key, is_private, created_at FROM users WHERE username = $1",
    [username],
  );

  if (result.rows.length === 0) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const user = applyAvatarUrl(result.rows[0]);
  res.status(200).json(user);
});

router.get("/", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const size = 15;
  const search = req.query.search as string;

  let baseQuery = "FROM users WHERE id != $1";
  const params: any[] = [user_id];

  if (search && search.trim() !== "") {
    params.push(`%${search.trim()}%`);
    baseQuery += ` AND username ILIKE $${params.length}`;
  }

  const countResult = await pool.query(`SELECT COUNT(*) ${baseQuery}`, params);
  const count = parseInt(countResult.rows[0].count);

  const items = await pool.query(
    `SELECT id, username, avatar_data, avatar_thumbnail_key, avatar_key, bio, is_private ${baseQuery} ORDER BY username ASC LIMIT $${params.length + 1}`,
    [...params, size],
  );

  const mappedUsers = items.rows.map((user: any) => applyAvatarUrl(user));

  res.json({
    data: mappedUsers,
    size,
    totalItems: count,
  });
});

export default router;
