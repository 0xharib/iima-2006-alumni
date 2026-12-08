CREATE TABLE IF NOT EXISTS memory_videos (
  post TEXT PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,
  object_key TEXT NOT NULL,
  byte_length INTEGER NOT NULL CHECK(byte_length>0),
  label TEXT NOT NULL
);
