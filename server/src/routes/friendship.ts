import { Router, Request, Response } from "express";
import pool from "../db";
import getUserId from "../util/userid";

const router = Router();

router.post("/request/:username", async (req: Request, res: Response) => {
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

  const addressee_id = addressee.rows[0];

  const result = await pool.query(
    "INSERT INTO friendships (requester_id, addressee_id) VALUES ($1, $2) RETURNING status",
    [user_id, addressee_id],
  );

  res.status(201).json(result.rows[0]);
});

router.post("/accept/:username", async (req: Request, res: Response) => {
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

  const requester_id = requester.rows[0];

  const result = await pool.query(
    `UPDATE friendships SET status = 'accepted' AND updated_at = NOW() WHERE addressee_id = $1 AND requester_id = $2 RETURNING status`,
    [user_id, requester_id],
  );

  res.status(201).json(result.rows[0]);
});

router.get("/me", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const result = await pool.query(
    `
    SELECT id, username, avatar_data
    FROM users
    WHERE id IN
    (SELECT requester_id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
    INTERSECT
    SELECT addressee_id FROM friendships WHERE requester_id = $1 AND status = 'accepted')
    `,
    [user_id],
  );
  res.status(200).json(result.rows);
});

router.get("/:username", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { username } = req.params;

  const subject = await pool.query("SELECT id FROM users WHERE username = $1", [username]);

  if (subject.rows.length === 0) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const user = subject.rows[0];

  const result = await pool.query(
    `
    SELECT id, username, avatar_data
    FROM users
    WHERE id IN
    (SELECT requester_id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
    INTERSECT
    SELECT addressee_id FROM friendships WHERE requester_id = $1 AND status = 'accepted')
    `,
    [user],
  );
  res.status(200).json(result.rows);
});

router.get("/alerts", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const result = await pool.query(
    `
    SELECT id, username, avatar_data
    FROM users
    WHERE id IN
    (SELECT requester_id FROM friendships WHERE addressee_id = $1 AND status = 'pending')
    `,
    [user_id],
  );
  res.status(200).json(result.rows);
});

router.delete("/:id", async (req: Request, res: Response) => {});

router.get("/user/:userId", async (req: Request, res: Response) => {});

export default router;
