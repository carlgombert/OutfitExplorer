-- ── Users ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) NOT NULL UNIQUE,
    username        VARCHAR(50)  NOT NULL UNIQUE,
    password_hash   TEXT         NOT NULL,
    bio             TEXT,
    avatar_data     TEXT,
    avatar_key      TEXT,
    avatar_thumbnail_data TEXT,
    avatar_thumbnail_key  TEXT,
    is_private      BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ── Clothing Items (Closet) ───────────────────────────────────
CREATE TABLE IF NOT EXISTS clothing_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name        VARCHAR(100) NOT NULL,
    category    VARCHAR(50)  NOT NULL CHECK (category IN ('Tops','Bottoms','Shoes','Accessories')),
    image_data   TEXT         NOT NULL,
    image_key    TEXT,
    thumbnail_data TEXT,
    thumbnail_key TEXT,
    color_hex   VARCHAR(7),
    color_h     SMALLINT,
    color_s     SMALLINT,
    color_l     SMALLINT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clothing_items_user ON clothing_items(user_id);
CREATE INDEX IF NOT EXISTS idx_clothing_items_category ON clothing_items(user_id, category);

-- ── Outfits ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS outfits (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name        VARCHAR(100),
    body        TEXT,
    is_thread   BOOLEAN      NOT NULL DEFAULT FALSE,
    is_draft    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_outfits_user ON outfits(user_id);
CREATE INDEX IF NOT EXISTS idx_outfits_user_created ON outfits(user_id, created_at DESC);

-- ── Outfit -> Clothing Item (many-to-many) ─────────────────────
CREATE TABLE IF NOT EXISTS outfit_items (
    outfit_id           UUID NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
    clothing_item_id    UUID NOT NULL REFERENCES clothing_items(id) ON DELETE CASCADE,
    position            SMALLINT NOT NULL DEFAULT 0,   -- display order within outfit
    PRIMARY KEY (outfit_id, clothing_item_id)
);

CREATE INDEX IF NOT EXISTS idx_outfit_items_outfit ON outfit_items(outfit_id);

-- ── Calendar (outfit planned per date) ────────────────────────
CREATE TABLE IF NOT EXISTS calendar_entries (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    outfit_id   UUID        NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
    planned_date DATE       NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, planned_date)              -- one outfit per user per day
);

CREATE INDEX IF NOT EXISTS idx_calendar_user_month ON calendar_entries(user_id, planned_date);

-- ── Friends ───────────────────────────────────────────────────
-- status: 'pending' (requester -> addressee) | 'accepted' | 'declined'
CREATE TABLE IF NOT EXISTS friendships (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    addressee_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status          VARCHAR(10) NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending','accepted','declined')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (requester_id <> addressee_id),
    UNIQUE (requester_id, addressee_id)
);

CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON friendships(addressee_id, status);
CREATE INDEX IF NOT EXISTS idx_friendships_requester ON friendships(requester_id, status);

-- ── Outfit Likes ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS outfit_likes (
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    outfit_id   UUID        NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, outfit_id)
);

CREATE INDEX IF NOT EXISTS idx_outfit_likes_outfit ON outfit_likes(outfit_id);

-- ── Outfit Comments ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS outfit_comments (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    outfit_id   UUID        NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body        TEXT        NOT NULL DEFAULT '',
    gif_url     TEXT,
    parent_id   UUID        REFERENCES outfit_comments(id) ON DELETE CASCADE,
    reply_count INT         NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_outfit_comments_outfit ON outfit_comments(outfit_id, created_at);
CREATE INDEX IF NOT EXISTS idx_outfit_comments_parent ON outfit_comments(parent_id);

-- ── Comment Likes ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS comment_likes (
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    comment_id  UUID        NOT NULL REFERENCES outfit_comments(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, comment_id)
);

CREATE INDEX IF NOT EXISTS idx_comment_likes_comment ON comment_likes(comment_id);

-- ── Notifications ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    actor_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type         VARCHAR(20) NOT NULL
                     CHECK (type IN ('comment','reply','mention','like','friend_request','friend_accepted')),
    outfit_id    UUID        REFERENCES outfits(id) ON DELETE CASCADE,
    comment_id   UUID        REFERENCES outfit_comments(id) ON DELETE CASCADE,
    is_read      BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(recipient_id, is_read) WHERE is_read = FALSE;

-- ── Messages ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS conversations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- normalized participant list (supports future group DMs)
CREATE TABLE IF NOT EXISTS conversation_participants (
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_conv_participants_user ON conversation_participants(user_id);

CREATE TABLE IF NOT EXISTS messages (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID        NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id       UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body            TEXT        NOT NULL,
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, sent_at);
