import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({ region: process.env.AWS_REGION });

function encodeS3Key(key: string) {
  return key
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

export function buildS3ObjectUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  if (!process.env.S3_BUCKET || !process.env.AWS_REGION) {
    console.warn(
      "S3_BUCKET or AWS_REGION is missing in environment variables. Cannot build S3 URL.",
    );
    return null;
  }

  return `https://${process.env.S3_BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${encodeS3Key(key)}`;
}

export async function getS3Object(
  key: string,
): Promise<{ body: Buffer; contentType: string } | null> {
  if (!process.env.S3_BUCKET) return null;

  try {
    const result = await s3.send(
      new GetObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: key,
      }),
    );

    const chunks: Buffer[] = [];
    if (result.Body) {
      for await (const chunk of result.Body as any) {
        chunks.push(chunk);
      }
    }

    return {
      body: Buffer.concat(chunks),
      contentType: result.ContentType || "application/octet-stream",
    };
  } catch (err) {
    console.error(`Failed to fetch S3 object: ${key}`, err);
    return null;
  }
}

export async function uploadBase64ToS3(key: string, dataUrl: string): Promise<string | null> {
  const bucket = process.env.S3_BUCKET;
  if (!bucket || !process.env.AWS_REGION) return null;

  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return null;
  const contentType = m[1];
  const body = Buffer.from(m[2], "base64");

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
