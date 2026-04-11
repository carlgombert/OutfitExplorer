import webpush from "web-push";
import pool from "../db";

const publicKey = process.env.VITE_VAPID_PUBLIC_KEY || "";
const privateKey = process.env.VAPID_PRIVATE_KEY || "";
const subject = process.env.VAPID_SUBJECT || "mailto:admin@outfitexplorer.com";

if (publicKey && privateKey) {
  webpush.setVapidDetails(subject, publicKey, privateKey);
  console.log("[Push] VAPID details set successfully.");
} else {
  console.warn("[Push] VAPID keys not found in environment variables. Push notifications will not work.");
}

/**
 * Send a push notification to all subscriptions for a specific user.
 */
export async function sendPushNotification(
  userId: string,
  payload: { title: string; body: string; data?: any }
) {
  try {
    const result = await pool.query(
      `SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = $1`,
      [userId]
    );

    if (result.rows.length === 0) return;

    const payloadString = JSON.stringify(payload);

    const promises = result.rows.map(async (row) => {
      const subscription = {
        endpoint: row.endpoint,
        keys: {
          p256dh: row.p256dh,
          auth: row.auth,
        },
      };

      try {
        await webpush.sendNotification(subscription as any, payloadString);
        console.log(`[Push] Successfully sent notification to user ${userId} at ${row.endpoint}`);
      } catch (err: any) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          // Subscription has expired or is no longer valid, remove it
          console.log(`[Push] Removing expired subscription for user ${userId}: ${row.endpoint}`);
          await pool.query(
            `DELETE FROM push_subscriptions WHERE endpoint = $1 AND user_id = $2`,
            [row.endpoint, userId]
          );
        } else {
          console.error(`[Push] Error sending to ${row.endpoint}:`, err);
        }
      }
    });

    await Promise.allSettled(promises);
  } catch (err) {
    console.error("[Push] sendPushNotification Error:", err);
  }
}
