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

  const addressee_id = addressee.rows[0].id;

  const result = await pool.query(
    "INSERT INTO friendships (requester_id, addressee_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING status",
    [user_id, addressee_id],
  );

  res.status(201).json(result.rows[0] || { status: "pending" });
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

  const requester_id = requester.rows[0].id;

  const result = await pool.query(
    `UPDATE friendships SET status = 'accepted', updated_at = NOW() WHERE addressee_id = $1 AND requester_id = $2 RETURNING status`,
    [user_id, requester_id],
  );

  res.status(201).json(result.rows[0]);
});

router.get("/friends/me", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const result = await pool.query(
    `
    SELECT id, username, avatar_data
    FROM users
    WHERE id IN (
      SELECT requester_id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
      UNION
      SELECT addressee_id FROM friendships WHERE requester_id = $1 AND status = 'accepted'
    )
    `,
    [user_id],
  );
  res.status(200).json(result.rows);
});

router.get("/friends/:username", async (req: Request, res: Response) => {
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

  const user = subject.rows[0].id;

  const result = await pool.query(
    `
    SELECT id, username, avatar_data
    FROM users
    WHERE id IN (
      SELECT requester_id FROM friendships WHERE addressee_id = $1 AND status = 'accepted'
      UNION
      SELECT addressee_id FROM friendships WHERE requester_id = $1 AND status = 'accepted'
    )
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
    SELECT u.id, u.username, u.avatar_data
    FROM users u
    JOIN friendships f ON f.requester_id = u.id
    WHERE f.addressee_id = $1 AND f.status = 'pending'
    `,
    [user_id],
  );
  res.status(200).json(result.rows);
});

router.get("/status/:username", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { username } = req.params;
  const target = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
  if (target.rows.length === 0) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const target_id = target.rows[0].id;

  const result = await pool.query(
    "SELECT requester_id, addressee_id, status FROM friendships WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)",
    [user_id, target_id],
  );

  if (result.rows.length === 0) {
    res.json({ status: "none" });
    return;
  }

  const friendship = result.rows[0];
  if (friendship.status === "accepted") {
    res.json({ status: "accepted" });
  } else if (friendship.requester_id === user_id) {
    res.json({ status: "pending_sent" });
  } else {
    res.json({ status: "pending_received" });
  }
});

router.delete("/:username", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { username } = req.params;

  const target = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
  if (target.rows.length === 0) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const target_id = target.rows[0].id;

  await pool.query(
    "DELETE FROM friendships WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)",
    [user_id, target_id],
  );

  res.status(204).send();
});

export default router;
