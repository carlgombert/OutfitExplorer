import { Router, Request, Response } from "express";
import pool from "../db";
import getUserId from "../util/userid";
import { deleteCacheByPrefix, getCachedJson, setCachedJson } from "../util/cache";
import { buildS3ObjectUrl } from "../util/s3";

const router = Router();
const MESSAGE_CACHE_TTL_SECONDS = 5;

// Get all conversations with messages for the current user
router.get("/", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const cacheKey = `messages:conversations:${user_id}`;
    const cached = await getCachedJson<any[]>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    // 1. Find all conversations for this user
    const convResult = await pool.query(
      `SELECT c.id AS conversation_id, u.username, u.avatar_data, u.avatar_thumbnail_key, u.avatar_key, MAX(m.sent_at) as last_activity
       FROM conversation_participants cp1
       JOIN conversation_participants cp2 ON cp1.conversation_id = cp2.conversation_id
       JOIN users u ON u.id = cp2.user_id
       JOIN conversations c ON c.id = cp1.conversation_id
       LEFT JOIN messages m ON m.conversation_id = c.id
       WHERE cp1.user_id = $1 AND cp2.user_id != $1
      GROUP BY c.id, u.username, u.avatar_data, u.avatar_thumbnail_key, u.avatar_key
       ORDER BY last_activity DESC NULLS LAST`,
      [user_id],
    );

    const conversations = convResult.rows;
    if (conversations.length === 0) {
      res.json([]);
      return;
    }

    const conversationIds = conversations.map((c) => c.conversation_id);

    // 2. Fetch all messages for these conversations
    const msgResult = await pool.query(
      `SELECT m.id, m.conversation_id, m.sender_id, m.body AS text, m.sent_at
       FROM messages m
       WHERE m.conversation_id = ANY($1)
       ORDER BY m.sent_at ASC`,
      [conversationIds],
    );

    const messages = msgResult.rows;

    // 3. Group messages by conversation
    const formattedConversations = conversations.map((conv) => {
      const convMessages = messages
        .filter((m) => m.conversation_id === conv.conversation_id)
        .map((m) => {
          const sent = new Date(m.sent_at);
          return {
            id: m.id,
            from: m.sender_id === user_id ? "me" : "them",
            text: m.text,
            time: m.sent_at, // Send raw timestamp for client to format
          };
        });

      return {
        id: conv.conversation_id,
        username: conv.username,
        avatar_data:
          buildS3ObjectUrl(
            (conv.avatar_thumbnail_key as string | null | undefined) ||
              (conv.avatar_key as string | null | undefined),
          ) ||
          conv.avatar_data,
        messages: convMessages,
      };
    });

    await setCachedJson(cacheKey, formattedConversations, MESSAGE_CACHE_TTL_SECONDS);
    res.json(formattedConversations);
  } catch (err) {
    console.error("Error fetching messages:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Send a message to a username
router.post("/:username", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { username } = req.params;
  const { text } = req.body;

  if (!text || text.trim() === "") {
    res.status(400).json({ error: "Message text is required" });
    return;
  }

  try {
    // Check if target user exists
    const targetResult = await pool.query("SELECT id FROM users WHERE username = $1", [username]);

    if (targetResult.rows.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const target_id = targetResult.rows[0].id;

    // Get sender's username to check if they're admin
    const senderResult = await pool.query("SELECT username FROM users WHERE id = $1", [user_id]);
    const senderUsername = senderResult.rows[0]?.username;

    // Allow messaging to/from admin without friendship requirement, otherwise verify friendship
    if (username !== "admin" && senderUsername !== "admin") {
      const friendCheck = await pool.query(
        `SELECT status FROM friendships 
         WHERE ((requester_id = $1 AND addressee_id = $2) 
            OR (requester_id = $2 AND addressee_id = $1))
         AND status = 'accepted'`,
        [user_id, target_id],
      );

      if (friendCheck.rows.length === 0) {
        res.status(403).json({ error: "You can only message confirmed friends" });
        return;
      }
    }

    // Find existing conversation
    const existingConv = await pool.query(
      `SELECT cp1.conversation_id
       FROM conversation_participants cp1
       JOIN conversation_participants cp2 ON cp1.conversation_id = cp2.conversation_id
       WHERE cp1.user_id = $1 AND cp2.user_id = $2`,
      [user_id, target_id],
    );

    let conversation_id;

    if (existingConv.rows.length > 0) {
      conversation_id = existingConv.rows[0].conversation_id;
    } else {
      // Create new conversation
      await pool.query("BEGIN");
      const newConv = await pool.query("INSERT INTO conversations DEFAULT VALUES RETURNING id");
      conversation_id = newConv.rows[0].id;

      await pool.query(
        "INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2), ($1, $3)",
        [conversation_id, user_id, target_id],
      );
      await pool.query("COMMIT");
    }

    // Insert message
    const newMessage = await pool.query(
      `INSERT INTO messages (conversation_id, sender_id, body)
       VALUES ($1, $2, $3)
       RETURNING id, body AS text, sent_at`,
      [conversation_id, user_id, text],
    );

    const m = newMessage.rows[0];
    const sent = new Date(m.sent_at);

    const messagePayload = {
      id: m.id,
      conversation_id,
      from: "them",
      text: m.text,
      time: m.sent_at,
    };

    const io = req.app.get("io");
    const userSockets = req.app.get("userSockets");
    const recipientSocketId = userSockets.get(target_id);

    if (recipientSocketId) {
      io.to(recipientSocketId).emit("new_message", {
        ...messagePayload,
        username: (await pool.query("SELECT username FROM users WHERE id = $1", [user_id])).rows[0]
          .username,
      });
    }

    await Promise.all([
      deleteCacheByPrefix(`messages:conversations:${user_id}`),
      deleteCacheByPrefix(`messages:conversations:${target_id}`),
    ]);

    res.status(201).json({
      id: m.id,
      conversation_id,
      from: "me",
      text: m.text,
      time: m.sent_at,
    });
  } catch (err) {
    await pool.query("ROLLBACK");
    console.error("Error sending message:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
