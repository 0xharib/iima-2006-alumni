CREATE TABLE IF NOT EXISTS literary_articles (
  slug TEXT PRIMARY KEY,
  author INTEGER NOT NULL REFERENCES roster(id),
  title TEXT NOT NULL,
  deck TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  body TEXT NOT NULL CHECK (json_valid(body) AND json_type(body)='array'),
  photos TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(photos) AND json_type(photos)='array'),
  position INTEGER NOT NULL,
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0,1))
);
CREATE INDEX IF NOT EXISTS literary_articles_by_author ON literary_articles(author,published,position);
