import { Router, Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import pool from "../db";
import getUserId from "../util/userid";

const router = Router();

const JWT_SECRET = process.env.JWT_SECRET || "";

function normalizeUsername(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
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
    const query = `UPDATE users SET ${updates.join(", ")}, updated_at = NOW() WHERE id = $${paramIdx++} RETURNING *`;
    const result = await pool.query(query, values);
    const user = result.rows[0];
    delete user.password_hash;
    res.status(200).json(user);
  } else {
    const result = await pool.query("SELECT * FROM users WHERE id = $1", [user_id]);
    const user = result.rows[0];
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

  const user = result.rows[0];
  delete user.password_hash;

  res.status(200).json(user);
});

router.get("/:id", async (req: Request, res: Response) => {
  const { id } = req.params;

  const result = await pool.query(
    "SELECT id, username, bio, avatar_data, is_private, created_at FROM users WHERE id = $1",
    [id],
  );

  if (result.rows.length === 0) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const user = result.rows[0];
  res.status(200).json(user);
});

router.get("/username/:username", async (req: Request, res: Response) => {
  const { username } = req.params;

  const result = await pool.query(
    "SELECT id, username, bio, avatar_data, is_private, created_at FROM users WHERE username = $1",
    [username],
  );

  if (result.rows.length === 0) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const user = result.rows[0];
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
    `SELECT id, username, avatar_data, bio, is_private ${baseQuery} ORDER BY username ASC LIMIT $${params.length + 1}`,
    [...params, size],
  );

  res.json({
    data: items.rows,
    size,
    totalItems: count,
  });
});

export default router;
