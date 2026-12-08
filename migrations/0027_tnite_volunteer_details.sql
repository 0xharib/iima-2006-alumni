ALTER TABLE tnite_volunteers ADD COLUMN ideas TEXT NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS tnite_organizer_lineup (
  member INTEGER PRIMARY KEY REFERENCES roster(id),
  idea TEXT NOT NULL DEFAULT '' CHECK(length(idea)<=180),
  actor INTEGER NOT NULL REFERENCES roster(id),
  updated INTEGER NOT NULL
);
