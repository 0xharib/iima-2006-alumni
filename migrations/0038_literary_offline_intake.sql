CREATE TABLE IF NOT EXISTS literary_offline_intake (
  submission TEXT PRIMARY KEY REFERENCES literary_submissions(id) ON DELETE CASCADE,
  entered_by INTEGER NOT NULL REFERENCES roster(id)
);
