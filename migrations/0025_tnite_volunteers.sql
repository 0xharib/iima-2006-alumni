CREATE TABLE IF NOT EXISTS tnite_volunteers (
  member INTEGER PRIMARY KEY REFERENCES roster(id),
  alumni INTEGER NOT NULL CHECK (alumni IN (0,1)),
  spouse INTEGER NOT NULL CHECK (spouse IN (0,1)),
  kids INTEGER NOT NULL CHECK (kids BETWEEN 0 AND 10),
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 300),
  updated INTEGER NOT NULL,
  CHECK (alumni+spouse+kids > 0)
);
