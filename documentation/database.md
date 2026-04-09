## Relationship Diagram

```mermaid
erDiagram
  users {
    uuid id PK
    string email
    string username
    text password_hash
    text bio
    text avatar_data
    text avatar_key
    text avatar_thumbnail_data
    text avatar_thumbnail_key
    boolean is_private
    timestamptz created_at
    timestamptz updated_at
  }
  clothing_items {
    uuid id PK
    uuid user_id FK
    string name
    string category
    text image_data
    text image_key
    text thumbnail_data
    text thumbnail_key
    string color_hex
    int color_h
    int color_s
    int color_l
    timestamptz created_at
  }
  outfits {
    uuid id PK
    uuid user_id FK
    string name
    text body
    boolean is_thread
    timestamptz created_at
    timestamptz updated_at
  }
  outfit_items {
    uuid outfit_id FK
    uuid clothing_item_id FK
    smallint position
  }
  calendar_entries {
    uuid id PK
    uuid user_id FK
    uuid outfit_id FK
    date planned_date
    timestamptz created_at
  }
  friendships {
    uuid id PK
    uuid requester_id FK
    uuid addressee_id FK
    string status
    timestamptz created_at
    timestamptz updated_at
  }
  outfit_likes {
    uuid user_id FK
    uuid outfit_id FK
    timestamptz created_at
  }
  outfit_comments {
    uuid id PK
    uuid outfit_id FK
    uuid user_id FK
    text body
    uuid parent_id FK
    int reply_count
    timestamptz created_at
  }
  notifications {
    uuid id PK
    uuid recipient_id FK
    uuid actor_id FK
    string type
    uuid outfit_id FK
    uuid comment_id FK
    boolean is_read
    timestamptz created_at
  }
  conversations {
    uuid id PK
    timestamptz created_at
  }
  conversation_participants {
    uuid conversation_id FK
    uuid user_id FK
  }
  messages {
    uuid id PK
    uuid conversation_id FK
    uuid sender_id FK
    text body
    timestamptz sent_at
  }
  users ||--o{ clothing_items : owns
  users ||--o{ outfits : creates
  outfits ||--o{ outfit_items : contains
  clothing_items ||--o{ outfit_items : "included in"
  users ||--o{ calendar_entries : plans
  outfits ||--o{ calendar_entries : "scheduled for"
  users ||--o{ friendships : requests
  users ||--o{ friendships : receives
  users ||--o{ outfit_likes : gives
  outfits ||--o{ outfit_likes : receives
  users ||--o{ outfit_comments : writes
  outfits ||--o{ outfit_comments : has
  outfit_comments ||--o{ outfit_comments : "reply to"
  users ||--o{ notifications : receives
  users ||--o{ notifications : "triggered by"
  outfits ||--o{ notifications : "related post"
  outfit_comments ||--o{ notifications : "related comment"
  conversations ||--o{ conversation_participants : includes
  users ||--o{ conversation_participants : "member of"
  conversations ||--o{ messages : contains
  users ||--o{ messages : sends
```
