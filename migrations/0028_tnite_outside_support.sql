CREATE TABLE IF NOT EXISTS tnite_outside_support (
  member INTEGER PRIMARY KEY REFERENCES roster(id),
  updated INTEGER NOT NULL
);
