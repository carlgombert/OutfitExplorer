function encodeS3Key(key: string) {
  return key
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

export function buildS3ObjectUrl(key: string | null | undefined): string | null {
  if (!key) return null;

  const bucket = process.env.S3_BUCKET;
  const region = process.env.AWS_REGION;
  if (!bucket || !region) return null;

  return `https://${bucket}.s3.${region}.amazonaws.com/${encodeS3Key(key)}`;
}
