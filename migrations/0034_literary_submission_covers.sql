CREATE TABLE IF NOT EXISTS literary_submission_covers (
  submission TEXT PRIMARY KEY NOT NULL REFERENCES literary_submissions(id) ON DELETE CASCADE,
  photo TEXT NOT NULL REFERENCES uploads(id) ON DELETE CASCADE
);
