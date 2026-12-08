CREATE TABLE IF NOT EXISTS literary_reads (
  slug TEXT NOT NULL REFERENCES literary_articles(slug) ON DELETE CASCADE,
  member INTEGER NOT NULL REFERENCES roster(id) ON DELETE CASCADE,
  first_read INTEGER NOT NULL,
  PRIMARY KEY(slug, member)
);
CREATE TABLE IF NOT EXISTS literary_submissions (
  id TEXT PRIMARY KEY NOT NULL,
  author INTEGER NOT NULL REFERENCES roster(id),
  title TEXT NOT NULL,
  deck TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='array'),
  submitted INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','archived')),
  reviewer INTEGER REFERENCES roster(id),
  reviewed INTEGER,
  article_slug TEXT UNIQUE REFERENCES literary_articles(slug)
);
CREATE INDEX IF NOT EXISTS literary_submissions_queue ON literary_submissions(state, submitted, id);
CREATE INDEX IF NOT EXISTS literary_submissions_author ON literary_submissions(author, submitted, id);
