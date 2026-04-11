import { Router, Request, Response } from "express";
import pool from "../db";
import getUserId from "../util/userid";
import { deleteCacheByPrefix, getCachedJson, setCachedJson } from "../util/cache";
import { applyAvatarUrl } from "../util/mapping";
import { sendPushNotification } from "../util/push";

const router = Router();
const MESSAGE_CACHE_TTL_SECONDS = 5;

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

    const convResult = await pool.query(
      `SELECT
         c.id AS conversation_id,
         u.id AS user_id,
         u.username,
         u.avatar_data,
         u.avatar_thumbnail_key,
         u.avatar_key,
         MAX(m.sent_at) as last_activity,
         COUNT(*) FILTER (WHERE m.sender_id != $1 AND m.is_read = FALSE)::int AS unread_count
       FROM conversation_participants cp1
       JOIN conversation_participants cp2 ON cp1.conversation_id = cp2.conversation_id
       JOIN users u ON u.id = cp2.user_id
       JOIN conversations c ON c.id = cp1.conversation_id
       LEFT JOIN messages m ON m.conversation_id = c.id
       WHERE cp1.user_id = $1 AND cp2.user_id != $1
      GROUP BY c.id, u.id, u.username, u.avatar_data, u.avatar_thumbnail_key, u.avatar_key
       ORDER BY last_activity DESC NULLS LAST`,
      [user_id],
    );

    const conversations = convResult.rows;
    if (conversations.length === 0) {
      res.json([]);
      return;
    }

    const conversationIds = conversations.map((c) => c.conversation_id);

    const msgResult = await pool.query(
      `SELECT m.id, m.conversation_id, m.sender_id, m.body AS text, m.sent_at, m.is_read
       FROM messages m
       WHERE m.conversation_id = ANY($1)
       ORDER BY m.sent_at ASC`,
      [conversationIds],
    );

    const messages = msgResult.rows;

    const formattedConversations = conversations.map((conv) => {
      const convMessages = messages
        .filter((m) => m.conversation_id === conv.conversation_id)
        .map((m) => {
          return {
            id: m.id,
            from: m.sender_id === user_id ? "me" : "them",
            text: m.text,
            time: m.sent_at,
            read: m.sender_id === user_id ? Boolean(m.is_read) : true,
          };
        });

      const mappedConv = applyAvatarUrl({ ...conv });

      return {
        id: conv.conversation_id,
        username: mappedConv.username,
        avatar_data: mappedConv.avatar_data,
        unread_count: conv.unread_count || 0,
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

router.post("/read/:conversationId", async (req: Request, res: Response) => {
  const user_id = getUserId(req);
  if (!user_id) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { conversationId } = req.params;

  try {
    const participant = await pool.query(
      `SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2`,
      [conversationId, user_id],
    );

    if (participant.rowCount === 0) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    await pool.query(
      `UPDATE messages
       SET is_read = TRUE, read_at = NOW()
       WHERE conversation_id = $1
         AND sender_id != $2
         AND is_read = FALSE`,
      [conversationId, user_id],
    );

    await deleteCacheByPrefix(`messages:conversations:${user_id}`);
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Error marking messages as read:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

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
    const targetResult = await pool.query("SELECT id FROM users WHERE username = $1", [username]);

    if (targetResult.rows.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const target_id = targetResult.rows[0].id;

    const senderResult = await pool.query("SELECT username FROM users WHERE id = $1", [user_id]);
    const senderUsername = senderResult.rows[0]?.username;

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
      await pool.query("BEGIN");
      const newConv = await pool.query("INSERT INTO conversations DEFAULT VALUES RETURNING id");
      conversation_id = newConv.rows[0].id;

      await pool.query(
        "INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2), ($1, $3)",
        [conversation_id, user_id, target_id],
      );
      await pool.query("COMMIT");
    }

    const newMessage = await pool.query(
      `INSERT INTO messages (conversation_id, sender_id, body, is_read)
       VALUES ($1, $2, $3, FALSE)
       RETURNING id, body AS text, sent_at`,
      [conversation_id, user_id, text],
    );

    const m = newMessage.rows[0];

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

    // Dispatch Push Notification
    try {
      await sendPushNotification(target_id, {
        title: `New message from @${senderUsername}`,
        body: text.length > 100 ? text.substring(0, 97) + "..." : text,
        data: { url: "/messages" },
      });
    } catch (pushErr) {
      console.error("[Messages] Push dispatch error:", pushErr);
    }

    res.status(201).json({
      id: m.id,
      conversation_id,
      from: "me",
      text: m.text,
      time: m.sent_at,
      read: false,
    });
  } catch (err) {
    await pool.query("ROLLBACK");
    console.error("Error sending message:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
