CREATE TABLE IF NOT EXISTS literary_pending_revisions (
  submission TEXT PRIMARY KEY NOT NULL REFERENCES literary_submissions(id) ON DELETE CASCADE,
  revision TEXT NOT NULL
);
