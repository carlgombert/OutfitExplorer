/*
import "dotenv/config";
import { Pool } from "pg";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { Jimp } from "jimp-compact";
import { Readable } from "stream";

const ITEM_THUMB_SIZE = 400;
const AVATAR_THUMB_SIZE = 200;
const ENTRY_TIMEOUT_MS = Number(process.env.THUMBNAIL_ENTRY_TIMEOUT_MS || 20000);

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

function parseDataUrl(dataUrl: string): { contentType: string; body: Buffer } | null {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return null;
  return { contentType: m[1], body: Buffer.from(m[2], "base64") };
}

async function downloadFromS3(key: string): Promise<Buffer> {
  const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  const stream = res.Body as Readable;
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
  });
}

async function uploadBuffer(key: string, body: Buffer, contentType: string): Promise<string> {
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return key;
}

async function generateThumbnail(sourceBuffer: Buffer, size: number): Promise<Buffer> {
  const image = await Jimp.read(sourceBuffer);
  image.resize({ w: size, h: size });
  return image.quality(80).getBufferAsync("image/jpeg" as any);
}

async function getSourceBuffer(
  imageKey: string | null,
  imageData: string | null,
): Promise<Buffer | null> {
  if (imageKey) {
    try {
      return await downloadFromS3(imageKey);
    } catch (e) {
      console.warn(`  Failed to download S3 key ${imageKey}:`, (e as Error).message);
    }
  }
  if (imageData) {
    const parsed = parseDataUrl(imageData);
    return parsed?.body ?? null;
  }
  return null;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise
      .then((result) => {
        clearTimeout(timer);
        resolve(result);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function run() {
  console.log("Scanning for items without thumbnails...\n");
  const items = await pool.query<ClothingRow>(
    `SELECT id, image_data, thumbnail_data, image_key, thumbnail_key
     FROM clothing_items
     WHERE thumbnail_key IS NULL
     ORDER BY created_at ASC`,
  );

  console.log(`Found ${items.rows.length} clothing item(s) without a thumbnail key.`);
  let itemsUpdated = 0;

  for (const row of items.rows) {
    process.stdout.write(`  [item ${row.id}] `);

    try {
      await withTimeout(
        (async () => {
          const src = await getSourceBuffer(row.image_key, row.image_data);
          if (!src) {
            console.log("skipped (no source image)");
            return;
          }

          let currentImageKey = row.image_key;

          if (!currentImageKey && row.image_data) {
            const parsed = parseDataUrl(row.image_data);
            if (parsed) {
              currentImageKey = await uploadBuffer(`items/${row.id}/full`, src, parsed.contentType);
              process.stdout.write(` full uploaded ${currentImageKey}, `);
            }
          }

          const thumbBuf = await generateThumbnail(src, ITEM_THUMB_SIZE);
          const thumbKey = await uploadBuffer(`items/${row.id}/thumb`, thumbBuf, "image/jpeg");

          await pool.query(
            `UPDATE clothing_items SET image_key = COALESCE(image_key, $1), thumbnail_key = $2 WHERE id = $3`,
            [currentImageKey, thumbKey, row.id],
          );

          itemsUpdated += 1;
          console.log(`thumbnail uploaded ${thumbKey}`);
        })(),
        ENTRY_TIMEOUT_MS,
        `item ${row.id}`,
      );
    } catch (e) {
      console.log(`failed: ${(e as Error).message}`);
    }
  }

  const users = await pool.query<UserRow>(
    `SELECT id, avatar_data, avatar_thumbnail_data, avatar_key, avatar_thumbnail_key
     FROM users
     WHERE avatar_thumbnail_key IS NULL
       AND (avatar_key IS NOT NULL OR avatar_data IS NOT NULL)
     ORDER BY created_at ASC`,
  );

  console.log(`\nFound ${users.rows.length} user(s) without an avatar thumbnail key.`);
  let usersUpdated = 0;

  for (const row of users.rows) {
    process.stdout.write(`  [user ${row.id}] `);

    try {
      await withTimeout(
        (async () => {
          const src = await getSourceBuffer(row.avatar_key, row.avatar_data);
          if (!src) {
            console.log("skipped (no source image)");
            return;
          }

          let currentAvatarKey = row.avatar_key;

          if (!currentAvatarKey && row.avatar_data) {
            const parsed = parseDataUrl(row.avatar_data);
            if (parsed) {
              currentAvatarKey = await uploadBuffer(
                `avatars/${row.id}/full`,
                src,
                parsed.contentType,
              );
              process.stdout.write(` full uploaded ${currentAvatarKey}, `);
            }
          }

          const thumbBuf = await generateThumbnail(src, AVATAR_THUMB_SIZE);
          const thumbKey = await uploadBuffer(`avatars/${row.id}/thumb`, thumbBuf, "image/jpeg");

          await pool.query(
            `UPDATE users SET avatar_key = COALESCE(avatar_key, $1), avatar_thumbnail_key = $2 WHERE id = $3`,
            [currentAvatarKey, thumbKey, row.id],
          );

          usersUpdated += 1;
          console.log(`thumbnail uploaded ${thumbKey}`);
        })(),
        ENTRY_TIMEOUT_MS,
        `user ${row.id}`,
      );
    } catch (e) {
      console.log(`failed: ${(e as Error).message}`);
    }
  }

  await pool.end();
  console.log(
    `\nDone. clothing_items: ${itemsUpdated} thumbnails generated, users: ${usersUpdated} thumbnails generated.`,
  );
}

run().catch(async (e) => {
  console.error("Script failed:", e);
  await pool.end();
  process.exit(1);
});

*/