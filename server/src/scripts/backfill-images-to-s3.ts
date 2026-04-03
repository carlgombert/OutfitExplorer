import "dotenv/config";
import { Pool } from "pg";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

type ClothingRow = {
  id: string;
  image_data: string | null;
  thumbnail_data: string | null;
  image_key: string | null;
  thumbnail_key: string | null;
};

type UserRow = {
  id: string;
  avatar_data: string | null;
  avatar_thumbnail_data: string | null;
  avatar_key: string | null;
  avatar_thumbnail_key: string | null;
};

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: process.env.DB_HOST?.includes("rds.amazonaws.com") ? { rejectUnauthorized: false } : false,
});

const s3 = new S3Client({ region: process.env.AWS_REGION });
const bucket = process.env.S3_BUCKET;

if (!bucket) {
  throw new Error("Missing S3_BUCKET env var");
}

function parseDataUrl(dataUrl: string) {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return null;
  return { contentType: m[1], body: Buffer.from(m[2], "base64") };
}

async function uploadIfPresent(key: string, dataUrl: string | null) {
  if (!dataUrl) return null;
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) return null;

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: parsed.body,
      ContentType: parsed.contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  return key;
}

async function run() {
  console.log("Starting image backfill to S3...");

  const items = await pool.query<ClothingRow>(
    `SELECT id, image_data, thumbnail_data, image_key, thumbnail_key
     FROM clothing_items
     ORDER BY created_at ASC`,
  );

  let itemsUpdated = 0;
  for (const row of items.rows) {
    const imageKey =
      row.image_key || (await uploadIfPresent(`items/${row.id}/full`, row.image_data));
    const thumbKey =
      row.thumbnail_key || (await uploadIfPresent(`items/${row.id}/thumb`, row.thumbnail_data));

    if (imageKey !== row.image_key || thumbKey !== row.thumbnail_key) {
      await pool.query(
        `UPDATE clothing_items SET image_key = $1, thumbnail_key = $2 WHERE id = $3`,
        [imageKey, thumbKey, row.id],
      );
      itemsUpdated += 1;
    }
  }

  const users = await pool.query<UserRow>(
    `SELECT id, avatar_data, avatar_thumbnail_data, avatar_key, avatar_thumbnail_key
     FROM users`,
  );

  let usersUpdated = 0;
  for (const row of users.rows) {
    const avatarKey =
      row.avatar_key || (await uploadIfPresent(`avatars/${row.id}/full`, row.avatar_data));
    const avatarThumbKey =
      row.avatar_thumbnail_key ||
      (await uploadIfPresent(`avatars/${row.id}/thumb`, row.avatar_thumbnail_data));

    if (avatarKey !== row.avatar_key || avatarThumbKey !== row.avatar_thumbnail_key) {
      await pool.query(
        `UPDATE users SET avatar_key = $1, avatar_thumbnail_key = $2 WHERE id = $3`,
        [avatarKey, avatarThumbKey, row.id],
      );
      usersUpdated += 1;
    }
  }

  await pool.end();
  console.log(
    `Backfill complete. clothing_items updated: ${itemsUpdated}, users updated: ${usersUpdated}`,
  );
}

run().catch(async (e) => {
  console.error("Backfill failed:", e);
  await pool.end();
  process.exit(1);
});
