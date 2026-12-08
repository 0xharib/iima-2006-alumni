CREATE TABLE IF NOT EXISTS tnite_reviewers (
  member INTEGER PRIMARY KEY REFERENCES tnite_editors(member)
);
