import pool from "../db";
import { deleteCacheByPrefix } from "./cache";

/**
 * Create a notification for a user.
 * Silently skips if actor === recipient (you don't notify yourself).
 */
export async function createNotification(
  recipient_id: string,
  actor_id: string,
  type: string,
  outfit_id?: string | null,
  comment_id?: string | null,
) {
  if (recipient_id === actor_id) return;

  try {
    // Try to update an existing notification to "refresh" it
    const updateResult = await pool.query(
      `UPDATE notifications
       SET created_at = NOW(), is_read = FALSE
       WHERE recipient_id = $1 
         AND actor_id = $2 
         AND type = $3 
         AND (outfit_id IS NOT DISTINCT FROM $4)
         AND (comment_id IS NOT DISTINCT FROM $5)
       RETURNING id`,
      [recipient_id, actor_id, type, outfit_id || null, comment_id || null],
    );

    if (updateResult.rows.length === 0) {
      await pool.query(
        `INSERT INTO notifications (recipient_id, actor_id, type, outfit_id, comment_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [recipient_id, actor_id, type, outfit_id || null, comment_id || null],
      );
    }
    await deleteCacheByPrefix(`notifications:unread:${recipient_id}`);
  } catch (err) {
    console.error("[createNotification] Error:", err);
  }
}

/**
 * Scan a comment body for @username mentions, look up user IDs,
 * and fire a 'mention' notification for each valid user found.
 */
export async function parseMentionsAndNotify(
  body: string,
  actor_id: string,
  outfit_id: string,
  comment_id: string,
  exclude_id?: string,
) {
  const mentionRegex = /@([a-zA-Z0-9_]+)/g;
  const usernames = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = mentionRegex.exec(body)) !== null) {
    usernames.add(match[1].toLowerCase());
  }

  if (usernames.size === 0) return;

  try {
    const result = await pool.query(
      `SELECT id FROM users WHERE LOWER(username) = ANY($1::text[])`,
      [Array.from(usernames)],
    );

    for (const row of result.rows) {
      if (row.id === exclude_id) continue;
      await createNotification(row.id, actor_id, "mention", outfit_id, comment_id);
    }
  } catch (err) {
    console.error("[parseMentionsAndNotify] Error:", err);
  }
}
