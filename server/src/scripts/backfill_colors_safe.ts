import "dotenv/config";
import pool from "../db";
import { getS3Object } from "../util/s3";
import { processItemColorInBackground } from "../util/colorProcessor";

/**
 * Throttled backfill script to safely repair missing or incorrect color metadata.
 * Processes in batches with a delay to protect server CPU.
 */
async function slowBackfill() {
  try {
    console.log("--- Starting Slow & Safe Color Backfill ---");
    
    // 1. Find all items that truly need color repair (null or likely incorrect)
    const itemsToFix = await pool.query(`
      SELECT id, image_key 
      FROM clothing_items 
      WHERE (color_h IS NULL OR color_s = 0) 
      AND image_key IS NOT NULL
      ORDER BY created_at DESC
    `);

    const total = itemsToFix.rowCount ?? 0;
    console.log(`Found ${total} items requiring color extraction.`);

    for (let i = 0; i < total; i++) {
      const item = itemsToFix.rows[i];
      console.log(`[${i + 1}/${total}] Processing item ${item.id}...`);

      try {
        const s3Obj = await getS3Object(item.image_key);
        if (s3Obj && s3Obj.body) {
          // Process current item
          await processItemColorInBackground(item.id, s3Obj.body);
        } else {
          console.warn(`Could not fetch S3 body for item ${item.id}`);
        }
      } catch (err) {
        console.error(`Error processing item ${item.id}:`, err);
      }

      // 2. The Throttling Part: Wait 1.5 seconds between each item to let CPU rest
      if (i < total - 1) {
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    }

    console.log("--- Backfill Completed successfully ---");
    process.exit(0);
  } catch (err) {
    console.error("Critical Backfill Error:", err);
    process.exit(1);
  }
}

void slowBackfill();
