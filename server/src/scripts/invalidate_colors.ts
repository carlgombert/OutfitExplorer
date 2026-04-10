import "dotenv/config";
import pool from "../db";

async function invalidateColorData() {
  try {
    console.log("Starting color data invalidation...");
    const result = await pool.query(`
      UPDATE clothing_items 
      SET 
        color_hex = NULL, 
        color_h = NULL, 
        color_s = NULL, 
        color_l = NULL
      WHERE color_h IS NOT NULL OR color_hex IS NOT NULL
    `);
    console.log(`Successfully invalidated color data for ${result.rowCount} items.`);
    process.exit(0);
  } catch (err) {
    console.error("Failed to invalidate color data:", err);
    process.exit(1);
  }
}

void invalidateColorData();
