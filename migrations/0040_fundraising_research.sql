CREATE TABLE IF NOT EXISTS fundraising_pledges_expanded (
  member INTEGER NOT NULL REFERENCES roster(id),
  cause TEXT NOT NULL CHECK (cause IN ('iima','sharanya')),
  amount INTEGER NOT NULL CHECK (typeof(amount)='integer' AND amount BETWEEN 1 AND 100000000),
  recognition TEXT NOT NULL CHECK (recognition IN ('anonymous','credit')),
  preference TEXT NOT NULL DEFAULT '' CHECK (preference IN ('','scholarship','research','seminar-hall','classroom')),
  updated INTEGER NOT NULL,
  revision TEXT NOT NULL,
  contacted_at INTEGER,
  contacted_by INTEGER REFERENCES roster(id),
  CHECK (cause='iima' OR preference=''),
  PRIMARY KEY (member,cause)
);

INSERT INTO fundraising_pledges_expanded SELECT * FROM fundraising_pledges;
DROP TABLE fundraising_pledges;
ALTER TABLE fundraising_pledges_expanded RENAME TO fundraising_pledges;
