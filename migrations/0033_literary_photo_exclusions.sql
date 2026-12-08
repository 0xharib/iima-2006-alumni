CREATE TABLE IF NOT EXISTS literary_photo_exclusions (
  slug TEXT NOT NULL REFERENCES literary_articles(slug) ON DELETE CASCADE,
  post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  PRIMARY KEY(slug, post)
);
