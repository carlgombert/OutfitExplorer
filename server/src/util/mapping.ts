import { buildS3ObjectUrl } from "./s3";

type JsonRow = Record<string, any>;
export function applyAvatarUrl(record: JsonRow): JsonRow {
  const hasAvatarSource = Boolean(
    (record.avatar_thumbnail_key as string | null | undefined) ||
    (record.avatar_key as string | null | undefined) ||
    (record.avatar_data as string | null | undefined),
  );

  const explicitUserId =
    (record.user_id as string | null | undefined) ||
    (record.sender_id as string | null | undefined);

  const canUseIdAsUserId =
    (record.id as string | null | undefined) &&
    !("name" in record) &&
    ("username" in record || "email" in record || "bio" in record || "is_private" in record);

  const userId = explicitUserId || (canUseIdAsUserId ? (record.id as string) : null);

  if (userId && hasAvatarSource) {
    record.avatar_data = `/api/users/${userId}/avatar`;
    delete record.avatar_thumbnail_key;
    delete record.avatar_key;
    return record;
  }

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
  const itemId = record.id as string | null | undefined;
  if (itemId) {
    const proxyThumbUrl = `/api/items/${itemId}/thumbnail`;
    const proxyImageUrl = `/api/items/${itemId}/image`;
    record.thumbnail_url = proxyThumbUrl;
    record.image_url = proxyImageUrl;
    record.image_data = proxyThumbUrl;

    delete record.thumbnail_key;
    delete record.image_key;
    return record;
  }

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
