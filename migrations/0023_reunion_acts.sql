CREATE TABLE reunion_sections (
  section TEXT PRIMARY KEY CHECK(section IN ('A','B','C','D')),
  lead INTEGER UNIQUE REFERENCES roster(id),
  message TEXT NOT NULL DEFAULT '',
  featured TEXT NOT NULL DEFAULT ''
);
INSERT INTO reunion_sections(section) VALUES ('A'),('B'),('C'),('D');
CREATE TABLE reunion_acts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member INTEGER NOT NULL REFERENCES roster(id),
  section TEXT NOT NULL REFERENCES reunion_sections(section),
  title TEXT NOT NULL,
  performer TEXT NOT NULL,
  minutes INTEGER CHECK(minutes > 0),
  notes TEXT NOT NULL DEFAULT '',
  teaser TEXT NOT NULL DEFAULT '',
  request_key TEXT NOT NULL,
  UNIQUE(member,request_key)
);
