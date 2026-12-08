CREATE TABLE IF NOT EXISTS literary_story_metadata (
  slug TEXT PRIMARY KEY NOT NULL REFERENCES literary_articles(slug) ON DELETE CASCADE,
  links TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(links) AND json_type(links)='array'),
  revision TEXT NOT NULL DEFAULT '',
  cover TEXT
);
CREATE TABLE IF NOT EXISTS literary_submission_links (
  submission TEXT PRIMARY KEY NOT NULL REFERENCES literary_submissions(id) ON DELETE CASCADE,
  links TEXT NOT NULL CHECK(json_valid(links) AND json_type(links)='array')
);
