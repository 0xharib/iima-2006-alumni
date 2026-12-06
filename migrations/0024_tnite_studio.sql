CREATE TABLE tnite_editors(member INTEGER PRIMARY KEY REFERENCES roster(id));
CREATE TABLE tnite_state(
  id INTEGER PRIMARY KEY CHECK(id=1),
  revision INTEGER NOT NULL DEFAULT 0,
  draft TEXT NOT NULL DEFAULT '{}',
  live TEXT,
  actor INTEGER REFERENCES roster(id),
  changed INTEGER,
  action TEXT
);
INSERT INTO tnite_state(id) VALUES(1);
CREATE TABLE tnite_history(
  revision INTEGER PRIMARY KEY, action TEXT NOT NULL, actor INTEGER NOT NULL,
  changed INTEGER NOT NULL, content TEXT
);
CREATE TRIGGER tnite_record AFTER UPDATE ON tnite_state BEGIN
  INSERT INTO tnite_history VALUES(NEW.revision,NEW.action,NEW.actor,NEW.changed,
    CASE WHEN NEW.action='save' THEN NEW.draft ELSE NEW.live END);
END;
