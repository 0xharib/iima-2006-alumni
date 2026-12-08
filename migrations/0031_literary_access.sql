CREATE TABLE IF NOT EXISTS literary_access (
  id INTEGER PRIMARY KEY CHECK(id=1),
  audience TEXT NOT NULL CHECK(audience IN ('reviewers','members'))
);
INSERT INTO literary_access(id,audience) VALUES(1,'reviewers') ON CONFLICT(id) DO NOTHING;
CREATE TABLE IF NOT EXISTS literary_reviewers (
  member INTEGER PRIMARY KEY REFERENCES roster(id)
);
CREATE TABLE IF NOT EXISTS literary_review_articles (
  slug TEXT PRIMARY KEY REFERENCES literary_articles(slug)
);
