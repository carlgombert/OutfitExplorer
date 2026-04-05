import { buildS3ObjectUrl } from "./s3";

type JsonRow = Record<string, any>;
export function applyAvatarUrl(record: JsonRow): JsonRow {
  const key =
    (record.avatar_thumbnail_key as string | null | undefined) ||
    (record.avatar_key as string | null | undefined);

  const url = buildS3ObjectUrl(key);
  if (url) {
    record.avatar_data = url;
  }

  delete record.avatar_thumbnail_key;
  delete record.avatar_key;
  return record;
}
export function applyItemUrls(record: JsonRow): JsonRow {
  const thumbUrl = buildS3ObjectUrl(record.thumbnail_key as string | null | undefined);
  const imageUrl = buildS3ObjectUrl(record.image_key as string | null | undefined);

  if (thumbUrl) {
    record.image_data = thumbUrl;
    record.thumbnail_url = thumbUrl;
  } else if (imageUrl) {
    record.image_data = imageUrl;
    record.thumbnail_url = imageUrl;
  }

  if (imageUrl) {
    record.image_url = imageUrl;
  }

  delete record.thumbnail_key;
  delete record.image_key;
  return record;
}
